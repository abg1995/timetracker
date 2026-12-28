import { View, Text, Image } from "@react-pdf/renderer";
import type { Body } from "@/lib/invoices";

export type HeaderProps = { o: Body["owner"]; img: string | null; issuer?: string };
export default function Letterhead({o,img,issuer}: HeaderProps) {
  return (
        <View
          style={{
            fontSize: 11, color: "#063B50", flexDirection: "row",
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
            {issuer && <Text>{issuer}</Text>}
          </View>
        </View>
  );
}
