#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=${1:?Pass the absolute output directory containing web/}
tmp=$(mktemp -d)
app="$tmp/Payload/Craft.app"
mkdir -p "$app"
cp -R "$out/web" "$app/web"
cp ../../icons/180.png "$app/Icon.png"
sips -Z 152 ../../icons/192.png --out "$app/IconPad.png" >/dev/null
sips -Z 167 ../../icons/192.png --out "$app/IconPro.png" >/dev/null
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos clang -fobjc-arc -Os -target arm64-apple-ios16.0 -isysroot "$sdk" -framework CoreGraphics -framework UIKit -framework Foundation -framework WebKit Main.m -o "$app/Craft"
python3 - "$app" "$tmp" <<'PY'
import plistlib,sys,pathlib,datetime,shutil,subprocess
app,tmp=map(pathlib.Path,sys.argv[1:])
bundle='com.creationix.craft'
profiles=pathlib.Path.home()/'Library/Developer/Xcode/UserData/Provisioning Profiles'
for p in profiles.glob('*.mobileprovision'):
    b=p.read_bytes()
    d=plistlib.loads(b[b.index(b'<?xml'):b.index(b'</plist>')+8])
    e=d['Entitlements']
    if e['application-identifier'].endswith('.*') and e.get('get-task-allow') and d['ExpirationDate']>datetime.datetime.now():
        break
else: raise SystemExit('An active wildcard development profile is required')
shutil.copy(p,app/'embedded.mobileprovision')
ent={'application-identifier':d['ApplicationIdentifierPrefix'][0]+'.'+bundle,
     'com.apple.developer.team-identifier':d['TeamIdentifier'][0], 'get-task-allow':True}
(tmp/'entitlements.plist').write_bytes(plistlib.dumps(ent))
info=dict(CFBundleIdentifier=bundle,CFBundleExecutable='Craft',CFBundleName='Craft',CFBundleDisplayName='Craft',
 CFBundleInfoDictionaryVersion='6.0', CFBundlePackageType='APPL',CFBundleShortVersionString='0.3',CFBundleVersion='3',
 CFBundleSupportedPlatforms=['iPhoneOS'],MinimumOSVersion='16.0',UIDeviceFamily=[2],LSRequiresIPhoneOS=True,
 UIApplicationSceneManifest=dict(UIApplicationSupportsMultipleScenes=False,
   UISceneConfigurations=dict(UIWindowSceneSessionRoleApplication=[
     dict(UISceneConfigurationName='Craft',UISceneDelegateClassName='SceneDelegate')])),
 UILaunchScreen={},UIRequiresFullScreen=True,UIStatusBarHidden=True,
 UISupportedInterfaceOrientations=['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],
 CFBundleIconFiles=['Icon.png','IconPad.png','IconPro.png'])
(app/'Info.plist').write_bytes(plistlib.dumps(info))
PY
codesign --force --sign "Apple Development" --entitlements "$tmp/entitlements.plist" --generate-entitlement-der "$app"
codesign --verify --strict "$app"
cd "$tmp"
ditto "$app" "$out/Craft.app"
ditto -ck --keepParent Payload "$out/Craft.ipa"
