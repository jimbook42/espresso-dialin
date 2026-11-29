package com.jimbook.espressodialin;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import java.util.Arrays;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private ValueCallback<Uri[]> csvSelection;
    private boolean handlingBack;

    @Override
    protected void load() {
        registerPlugin(AndroidShell.class);
        super.load();
        ActivityResultLauncher<Intent> csvPicker = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(), result -> {
                ValueCallback<Uri[]> callback = csvSelection;
                csvSelection = null;
                if (callback != null) {
                    callback.onReceiveValue(android.webkit.WebChromeClient.FileChooserParams.parseResult(
                        result.getResultCode(), result.getData()));
                }
            });
        bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!Arrays.asList(params.getAcceptTypes()).contains("text/csv")) {
                    return super.onShowFileChooser(view, callback, params);
                }
                if (csvSelection != null) {
                    callback.onReceiveValue(null);
                    return true;
                }
                csvSelection = callback;
                // CSVs can be labelled text/plain, application/octet-stream or vendor-specific
                // types by providers. Let the existing importer validate the selected content.
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*");
                try {
                    csvPicker.launch(intent);
                } catch (ActivityNotFoundException error) {
                    csvSelection = null;
                    callback.onReceiveValue(null);
                    view.evaluateJavascript("document.dispatchEvent(new Event('dialin-csv-picker-unavailable'))", null);
                }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String[] resources = request.getResources();
                if (!"https://localhost/".equals(request.getOrigin().toString())
                    && !"https://localhost".equals(request.getOrigin().toString())) {
                    request.deny();
                    return;
                }
                if (resources.length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) {
                    super.onPermissionRequest(request);
                } else {
                    request.deny();
                }
            }
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (handlingBack) return;
                handlingBack = true;
                WebView webView = bridge.getWebView();
                // WebView.canGoBack() can skip same-document entries without a user gesture.
                webView.evaluateJavascript(
                    "!document.dispatchEvent(new Event('dialin-android-back', {cancelable:true}))",
                    handled -> {
                        handlingBack = false;
                        if ("true".equals(handled)) return;
                        if (webView.canGoBack()) webView.goBack();
                        else moveTaskToBack(true);
                    });
            }
        });
    }
}
