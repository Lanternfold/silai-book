package in.silai.book;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Read-only access to files in cache/share, only for apps we grant a URI to. */
public class ShareProvider extends ContentProvider {
    private File file(Uri u) { return new File(new File(getContext().getCacheDir(), "share"), new File(u.getLastPathSegment()).getName()); }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] proj, String s, String[] a, String o) {
        String[] cols = proj != null ? proj : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(cols);
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = file(u).getName();
            if (OpenableColumns.SIZE.equals(cols[i])) row[i] = file(u).length();
        }
        c.addRow(row);
        return c;
    }
    @Override public String getType(Uri u) {
        String n = u.getLastPathSegment();
        return n.endsWith(".pdf") ? "application/pdf" : n.endsWith(".csv") ? "text/csv" : "application/json";
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
