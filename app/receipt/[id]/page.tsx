import { Suspense } from "react";
import { ReceiptView } from "./receipt-view";

export default function ReceiptPage() {
  return (
    <Suspense fallback={null}>
      <ReceiptView />
    </Suspense>
  );
}
