"use client";
import { Document, Page, Text, View, Image, pdf } from "@react-pdf/renderer";
import { logo } from "./ProjectPDF";
import { totals, type Invoice } from "@/lib/invoices";
export async function downloadInvoice(r: Invoice, en: boolean) {
  const b = r.body,
    o = b.owner,
    img = o.emblem ? await logo() : null;
  const lang = en ? "en-GB" : "es-ES";
  const money = (v: number) =>
    new Intl.NumberFormat(lang, { style: "currency", currency: "EUR" }).format(
      v / 100,
    );
  const date = (d: string) =>
    new Date(d + "T12:00:00Z").toLocaleDateString(lang, { timeZone: "UTC" });
  const t = totals(b.lines, b.tax);
  const title = (en ? "Invoice" : "Factura") + " " + (r.number ?? "");
  const blob = await pdf(
    <Document title={title}>
      <Page
        size="A4"
        style={{
          padding: 42,
          paddingBottom: 64,
          fontSize: 11,
          color: "#063B50",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            borderBottom: "2 solid #B99A59",
            paddingBottom: 15,
            marginBottom: 16,
          }}
        >
          {img && (
            <Image
              src={img}
              style={{ width: 72, height: 72, marginRight: 16 }}
            />
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontFamily: "Times-Bold" }}>
              {o.full_name}
            </Text>
            <Text>{o.brand}</Text>
            <Text>
              {[o.email, o.phone, o.website].filter(Boolean).join(" · ")}
            </Text>
            <Text>{b.issuer}</Text>
          </View>
        </View>
        <Text style={{ fontSize: 21, marginBottom: 8 }}>{title}</Text>
        {r.status !== "sent" && (
          <Text fixed style={{ color: "#ae2433", fontSize: 16 }}>
            {r.status === "draft"
              ? en
                ? "DRAFT"
                : "BORRADOR"
              : en
                ? "CANCELLED"
                : "CANCELADA"}
          </Text>
        )}
        <Text>
          {en ? "Issued" : "Emisión"} · {date(b.issued)}{" "}
          {en ? "Due" : "Vencimiento"} · {date(b.due)}
        </Text>
        <Text style={{ marginTop: 16, fontSize: 14 }}>
          {en ? "Bill to" : "Cliente"} · {b.client}
        </Text>
        <Text>{b.recipient}</Text>
        <Text style={{ marginVertical: 15 }}>
          {en ? "Services" : "Servicios"} {b.source}
        </Text>
        {b.lines.map((l, i) => (
          <View
            key={i}
            wrap={false}
            style={{
              flexDirection: "row",
              paddingVertical: 7,
              borderBottom: "1 solid #dae4e8",
            }}
          >
            <Text style={{ flex: 1 }}>
              {l.title}
              {l.ms
                ? " · " +
                  (l.ms / 3600000).toLocaleString(lang, {
                    maximumFractionDigits: 4,
                  }) +
                  " h × " +
                  money(l.rate!) +
                  "/h"
                : ""}
            </Text>
            <Text style={{ width: 110, textAlign: "right" }}>
              {money(l.cents)}
            </Text>
          </View>
        ))}
        <View wrap={false} style={{ textAlign: "right", marginTop: 18 }}>
          {b.tax > 0 && (
            <Text>
              {en ? "Subtotal" : "Base"} · {money(t.base)}{" "}
              {en ? "Tax" : "Impuesto"} {(b.tax / 100).toLocaleString(lang)}% ·{" "}
              {money(t.extra)}
            </Text>
          )}
          <Text
            style={{
              backgroundColor: "#063B50",
              color: "white",
              padding: 12,
              fontSize: 15,
              marginVertical: 10,
            }}
          >
            Total · {money(r.total)}
          </Text>
          {r.paid > 0 && (
            <Text>
              {en ? "Paid" : "Cobrado"} · {money(r.paid)}{" "}
              {en ? "Balance due" : "Pendiente"} · {money(r.total - r.paid)}
            </Text>
          )}
        </View>
        <Text
          fixed
          style={{ position: "absolute", bottom: 25, right: 42 }}
          render={({ pageNumber, totalPages }) =>
            title + " · " + pageNumber + "/" + totalPages
          }
        />
      </Page>
    </Document>,
  ).toBlob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (r.number || "draft") + "-" + lang + ".pdf";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
