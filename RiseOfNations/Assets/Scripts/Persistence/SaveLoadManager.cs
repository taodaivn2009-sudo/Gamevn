using System;
using System.IO;
using System.Text;
using Newtonsoft.Json;
using RiseOfNations.Core;
using UnityEngine;

namespace RiseOfNations.Persistence
{
    [Serializable]
    public class SaveEnvelope
    {
        public int SchemaVersion = 1;
        public int SlotId;
        public string SavedAtIso;
        public string Checksum;
        public WorldStateData State;
    }

    /// <summary>
    /// Offline versioned save manager supporting 5 manual slots + autosave with FNV-1a corruption checks.
    /// </summary>
    public class SaveLoadManager
    {
        public const int CurrentSchemaVersion = 1;
        public const int MaxManualSlots = 5;
        private readonly string _baseDir;

        public SaveLoadManager(string baseDirectory = null)
        {
            _baseDir = string.IsNullOrEmpty(baseDirectory)
                ? Path.Combine(Application.persistentDataPath, "Saves")
                : baseDirectory;
            Directory.CreateDirectory(_baseDir);
        }

        public static string ComputeChecksum(string payload)
        {
            uint hash = 0x811c9dc5;
            byte[] bytes = Encoding.UTF8.GetBytes(payload);
            for (int i = 0; i < bytes.Length; i++)
            {
                hash ^= bytes[i];
                hash *= 0x01000193;
            }
            return hash.ToString("x8");
        }

        public string GetSlotPath(int slotId) => Path.Combine(_baseDir, $"save_slot_{slotId}.json");

        public string SerializeEnvelope(WorldStateData state, int slotId)
        {
            state.SchemaVersion = CurrentSchemaVersion;
            string stateJson = JsonConvert.SerializeObject(state);
            var envelope = new SaveEnvelope
            {
                SchemaVersion = CurrentSchemaVersion,
                SlotId = slotId,
                SavedAtIso = DateTime.UtcNow.ToString("o"),
                Checksum = ComputeChecksum(stateJson),
                State = state
            };
            return JsonConvert.SerializeObject(envelope, Formatting.Indented);
        }

        public bool TryDeserializeEnvelope(string rawJson, out WorldStateData state, out string error)
        {
            state = null;
            error = null;
            try
            {
                var env = JsonConvert.DeserializeObject<SaveEnvelope>(rawJson);
                if (env == null || env.State == null || string.IsNullOrEmpty(env.Checksum))
                {
                    error = "Save file missing required metadata.";
                    return false;
                }
                string recomputed = ComputeChecksum(JsonConvert.SerializeObject(env.State));
                if (!string.Equals(recomputed, env.Checksum, StringComparison.Ordinal))
                {
                    error = "Save data checksum mismatch (corrupted file).";
                    return false;
                }
                env.State.SchemaVersion = CurrentSchemaVersion;
                state = env.State;
                return true;
            }
            catch (Exception ex)
            {
                error = ex.Message;
                return false;
            }
        }

        public void SaveSlot(WorldStateData state, int slotId)
        {
            File.WriteAllText(GetSlotPath(slotId), SerializeEnvelope(state, slotId));
        }

        public bool TryLoadSlot(int slotId, out WorldStateData state, out string error)
        {
            string path = GetSlotPath(slotId);
            if (!File.Exists(path))
            {
                state = null;
                error = "Save slot is empty.";
                return false;
            }
            return TryDeserializeEnvelope(File.ReadAllText(path), out state, out error);
        }

        public void DeleteSlot(int slotId)
        {
            string path = GetSlotPath(slotId);
            if (File.Exists(path)) File.Delete(path);
        }
    }
}
