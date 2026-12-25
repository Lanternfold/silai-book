package in.silai.book;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.*;
import org.json.*;

public class MainActivity extends Activity {
    private static final int PICK_BACKUP = 1;
    private WebView web;

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("back()", new android.webkit.ValueCallback<String>() {
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    private static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req != PICK_BACKUP || res != RESULT_OK || data == null) return;
        try {
            String text = readAll(getContentResolver().openInputStream(data.getData()));
            web.evaluateJavascript("restore(" + JSONObject.quote(text) + ")", null);
        } catch (Exception e) { toast("Could not read that file"); }
    }

    private void toast(final String s) {
        runOnUiThread(new Runnable() { public void run() {
            Toast.makeText(MainActivity.this, s, Toast.LENGTH_LONG).show();
        }});
    }

    private File shareFile(String name) {
        File dir = new File(getCacheDir(), "share");
        dir.mkdirs();
        return new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
    }

    private void share(File f, String mime, String text) {
        Uri uri = Uri.parse("content://in.silai.book.share/" + f.getName());
        Intent i = new Intent(Intent.ACTION_SEND).setType(mime);
        i.putExtra(Intent.EXTRA_STREAM, uri);
        if (text.length() > 0) i.putExtra(Intent.EXTRA_TEXT, text);
        i.setClipData(ClipData.newRawUri("", uri));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(i, "Share"));
    }

    class Bridge {
        private final AtomicFile store = new AtomicFile(new File(getFilesDir(), "data.json"));

        @JavascriptInterface public String load() {
            try { return readAll(store.openRead()); }
            catch (FileNotFoundException e) { return ""; }
            catch (IOException e) { return "ERROR"; }
        }

        @JavascriptInterface public boolean save(String json) {
            FileOutputStream out = null;
            try {
                out = store.startWrite();
                out.write(json.getBytes("UTF-8"));
                store.finishWrite(out);
                return true;
            } catch (IOException e) {
                if (out != null) store.failWrite(out);
                return false;
            }
        }

        @JavascriptInterface public void shareText(String text) {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                .setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Send"));
        }

        @JavascriptInterface public void shareFileText(String name, String mime, String content) {
            try {
                File f = shareFile(name);
                Writer w = new OutputStreamWriter(new FileOutputStream(f), "UTF-8");
                w.write(content);
                w.close();
                share(f, mime, "");
            } catch (IOException e) { toast("Export failed"); }
        }

        @JavascriptInterface public void pickBackup() {
            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK_BACKUP);
        }

        @JavascriptInterface public void sharePdf(String json) {
            try {
                JSONObject o = new JSONObject(json);
                File f = shareFile(o.getString("file"));
                InvoicePdf.write(o, f);
                share(f, "application/pdf", o.optString("message"));
            } catch (Exception e) { toast("Could not create the PDF"); }
        }
    }
}
