#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface Craft : NSObject <NSApplicationDelegate, WKNavigationDelegate, NSWindowDelegate>
@property (strong) NSWindow *window;
@property (strong) WKWebView *web;
@property (strong) NSURL *root;
@end

@implementation Craft
- (void)home:(id)sender {
    [self.web loadFileURL:[self.root URLByAppendingPathComponent:@"index.html"] allowingReadAccessToURL:self.root];
}
- (void)family:(id)sender {
    [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"https://craft.revision.site/app/"]]];
}
- (NSMenu *)menu:(NSString *)title {
    NSMenuItem *item = [NSApp.mainMenu addItemWithTitle:title action:nil keyEquivalent:@""];
    item.submenu = [[NSMenu alloc] initWithTitle:title];
    return item.submenu;
}
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    NSApp.mainMenu = [NSMenu new];
    NSMenu *app = [self menu:@"Craft"];
    [app addItemWithTitle:@"About Craft" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItemWithTitle:@"Hide Craft" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"Quit Craft" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *game = [self menu:@"Game"];
    [game addItemWithTitle:@"Main Menu" action:@selector(home:) keyEquivalent:@"1"].target = self;
    [game addItemWithTitle:@"Family Games" action:@selector(family:) keyEquivalent:@"2"].target = self;
    NSMenu *edit = [self menu:@"Edit"];
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSMenu *window = [self menu:@"Window"];
    [window addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [window addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [window addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask =
        NSEventModifierFlagControl | NSEventModifierFlagCommand;
    NSApp.windowsMenu = window;

    self.root = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"web" isDirectory:YES];
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    // Play data is on by default only in a copy built by hand, which has
    // no store receipt.
    BOOL test = ![NSFileManager.defaultManager fileExistsAtPath:NSBundle.mainBundle.appStoreReceiptURL.path ?: @""];
    config.applicationNameForUserAgent = test ? @"CraftMac CraftTest" : @"CraftMac";
    config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    NSRect frame = NSScreen.mainScreen.visibleFrame;
    NSRect rect = NSMakeRect(0,0,MIN(1152,frame.size.width*.92),MIN(720,frame.size.height*.9));
    self.window = [[NSWindow alloc] initWithContentRect:rect styleMask:
        NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"Craft";
    self.window.releasedWhenClosed = NO;
    self.window.delegate = self;
    self.window.contentMinSize = NSMakeSize(720,500);
    self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    self.web = [[WKWebView alloc] initWithFrame:rect configuration:config];
    self.web.navigationDelegate = self;
    self.web.allowsMagnification = NO;
    self.window.contentView = self.web;
    [self.window center];
    [self.window setFrameAutosaveName:@"Craft"];
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.web];
    [NSApp activateIgnoringOtherApps:YES];
    [self home:nil];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
  decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    if (url.isFileURL && [url.path.stringByDeletingLastPathComponent isEqualToString:self.root.path] &&
        ([url.lastPathComponent isEqualToString:@"index.html"] || [url.lastPathComponent isEqualToString:@"game.html"])) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    if ([url.scheme isEqualToString:@"https"] && [url.host isEqualToString:@"craft.revision.site"] && !url.port) {
        if ([url.path isEqualToString:@"/native-menu"]) {
            decide(WKNavigationActionPolicyCancel);
            [self home:nil];
            return;
        }
        if (action.sourceFrame.request.URL.isFileURL && [url.query isEqualToString:@"browser"]) {
            [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@"https://craft.revision.site/app/"]];
        } else {
            decide(WKNavigationActionPolicyAllow);
            return;
        }
    }
    decide(WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled || ![error.domain isEqualToString:NSURLErrorDomain]) return;
    [self home:nil];
    NSAlert *alert = [NSAlert alertWithError:error];
    [alert beginSheetModalForWindow:self.window completionHandler:nil];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web { [self home:nil]; }
@end

int main(void) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        Craft *delegate = [Craft new];
        app.delegate = delegate;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        [app run];
        return 0;
    }
}
