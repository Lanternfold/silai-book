package in.silai.book;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import java.io.*;
import java.util.ArrayList;
import java.util.List;
import org.json.*;

/** Draws an A4 invoice. All amounts arrive already formatted from the UI. */
class InvoicePdf {
    private final PdfDocument doc = new PdfDocument();
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private PdfDocument.Page page;
    private Canvas c;
    private float y;
    private int pages = 0;

    static void write(JSONObject o, File f) throws Exception {
        InvoicePdf d = new InvoicePdf();
        d.draw(o);
        FileOutputStream out = new FileOutputStream(f);
        d.doc.writeTo(out);
        out.close();
        d.doc.close();
    }

    private void newPage() {
        if (page != null) doc.finishPage(page);
        page = doc.startPage(new PdfDocument.PageInfo.Builder(595, 842, ++pages).create());
        c = page.getCanvas();
        y = 56;
    }

    private void room(float h) { if (y + h > 800) newPage(); }

    private void text(String s, float x, float size, boolean bold, Paint.Align align) {
        p.setTextSize(size);
        p.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        p.setTextAlign(align);
        c.drawText(s, x, y, p);
    }

    private List<String> wrap(String s, float width, float size) {
        p.setTextSize(size);
        p.setTypeface(Typeface.DEFAULT);
        List<String> lines = new ArrayList<String>();
        for (String para : s.split("\n")) {
            while (para.length() > 0) {
                int n = p.breakText(para, true, width, null);
                if (n < para.length()) {
                    int space = para.lastIndexOf(' ', n);
                    if (space > 0) n = space;
                }
                lines.add(para.substring(0, n));
                para = para.substring(n).trim();
            }
        }
        return lines;
    }

    private void block(String s, float size) {
        for (String line : wrap(s, 500, size)) {
            room(size + 5);
            text(line, 40, size, false, Paint.Align.LEFT);
            y += size + 5;
        }
    }

    private void rule() { c.drawLine(40, y, 555, y, p); y += 18; }

    private void draw(JSONObject o) throws Exception {
        newPage();
        text(o.getString("business"), 40, 20, true, Paint.Align.LEFT);
        text("INVOICE", 555, 20, true, Paint.Align.RIGHT);
        y += 20;
        block(o.optString("businessInfo"), 10);
        y += 6;
        rule();
        text("Bill to", 40, 10, true, Paint.Align.LEFT);
        text(o.getString("number"), 555, 11, true, Paint.Align.RIGHT);
        y += 16;
        float top = y;
        block(o.getString("client"), 11);
        float left = y;
        y = top;
        text("Date: " + o.getString("date"), 555, 10, false, Paint.Align.RIGHT);
        y += 15;
        if (o.optString("due").length() > 0) text("Due: " + o.getString("due"), 555, 10, false, Paint.Align.RIGHT);
        y = Math.max(left, y + 15) + 8;
        rule();
        text("Item", 40, 10, true, Paint.Align.LEFT);
        text("Qty", 370, 10, true, Paint.Align.RIGHT);
        text("Rate", 460, 10, true, Paint.Align.RIGHT);
        text("Amount", 555, 10, true, Paint.Align.RIGHT);
        y += 8;
        rule();
        JSONArray items = o.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
            JSONArray row = items.getJSONArray(i);
            List<String> name = wrap(row.getString(0), 280, 11);
            room(16 * name.size() + 4);
            text(row.getString(1), 370, 11, false, Paint.Align.RIGHT);
            text(row.getString(2), 460, 11, false, Paint.Align.RIGHT);
            text(row.getString(3), 555, 11, false, Paint.Align.RIGHT);
            for (String line : name) { text(line, 40, 11, false, Paint.Align.LEFT); y += 16; }
            y += 4;
        }
        room(160);
        rule();
        JSONArray totals = o.getJSONArray("totals");
        for (int i = 0; i < totals.length(); i++) {
            JSONArray row = totals.getJSONArray(i);
            boolean bold = i == totals.length() - 1;
            text(row.getString(0), 460, 11, bold, Paint.Align.RIGHT);
            text(row.getString(1), 555, 11, bold, Paint.Align.RIGHT);
            y += 18;
        }
        y += 12;
        block(o.optString("notes"), 10);
        doc.finishPage(page);
    }
}
