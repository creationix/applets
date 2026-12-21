# Offline device builds

Run `bun native/pack.js` at the repository root on ryze in a copy containing
`native`, `fly`, `libs`, `vendor`, `imgs`, `phone.js` and `update.js`.
Copy the resulting three HTML files from `dist/` into an otherwise empty
`web/` directory under a private staging directory on the Mac.
Run the small platform packaging steps with that directory's absolute path.

    bash native/android/build.sh /tmp/craft-package
    bash native/ios/build.sh /tmp/craft-package
    bash native/macos/build.sh /tmp/craft-package

Android uses the local Android debug signing identity. The iPad build
uses the Mac's Apple Development identity and matching wildcard profile.
Keep signed packages and provisioning files out of git and the public site.
Use adb to install Craft.apk and launch studio.roama.craft/.Main on TV.
Use xcrun devicectl to install Craft.app on provisioned iPads.

TV starts in the hosted family lobby at /app/. Choose Play now, join or
watch a live game, enter a code or open the separate Offline world.
The bundled tv.html is a player picker for that save and the fallback
if the site cannot load. Online saves and accounts belong to the hosted
origin. Offline saves stay in the local WebView. Both use fly/tv.js and
fly/menu-pad.js. Deploy the web pages before installing the APK.
Use the D-pad and A to select. Start pauses gameplay. Back closes menus.
Right stick orbits
the host while watching in 3D, and R3 resets the camera.

The Android APK also runs on phones. It selects the touch menu on phones
and the remote menu on TVs. Install with adb install -r on the target device.

The Mac build produces a locally signed Craft.app for the build machine
and Craft-macOS.zip. Copy the app to ~/Applications. Command-1 opens the
main menu and Command-2 opens Family Games. Control-Command-F toggles
full screen. Use the browser shortcut to create a guest login code.

On iPad, choose a mode from the main menu and tap Pause while playing to
return. Family Games opens in WKWebView and accepts guest login codes.
The browser shortcut keeps full sign-in and existing browser saves accessible.
