#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace RiseOfNations.Editor
{
    /// <summary>
    /// Command-line & Editor build entry point for Android ARM64 IL2CPP APK output.
    /// </summary>
    public static class AndroidBuildCommand
    {
        private const string OutputApkPath = "Build/Android/RiseOfNations-Android.apk";

        [MenuItem("RISE OF NATIONS/Build Android ARM64 APK")]
        public static void BuildAndroidArm64Apk()
        {
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel26;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;
            EditorUserBuildSettings.buildAppBundle = false;

            string fullDir = Path.GetDirectoryName(OutputApkPath);
            if (!string.IsNullOrEmpty(fullDir)) Directory.CreateDirectory(fullDir);

            var options = new BuildPlayerOptions
            {
                scenes = new[]
                {
                    "Assets/Scenes/MainMenu.unity",
                    "Assets/Scenes/GameWorld.unity"
                },
                locationPathName = OutputApkPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new Exception($"Android ARM64 APK build failed: {report.summary.result}");
            }

            Debug.Log($"[RISE OF NATIONS] Android ARM64 APK built successfully at {OutputApkPath} ({report.summary.totalSize} bytes)");
        }
    }
}
#endif
