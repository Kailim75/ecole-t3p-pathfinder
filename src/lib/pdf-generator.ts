import html2pdf from "html2pdf.js";

export async function elementToPdfBlob(element: HTMLElement): Promise<Blob> {
  const opt = {
    margin: 10,
    filename: "doc.pdf",
    image: { type: "jpeg" as const, quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
  };
  const worker = html2pdf().set(opt).from(element).toPdf();
  const pdf = await worker.get("pdf");
  const blob = pdf.output("blob");
  return blob;
}
