export async function extract(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error("Choose a file under 5 MB.");
  const data = await file.arrayBuffer();
  let text = "";
  if (/\.txt$/i.test(file.name)) text = new TextDecoder().decode(data);
  else if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const xml = unzipSync(new Uint8Array(data), {
      filter: (f) => f.name === "word/document.xml" && f.originalSize < 8000000,
    })["word/document.xml"];
    if (!xml) throw Error("Unable to read this DOCX. Try pasting the text.");
    const doc = new DOMParser().parseFromString(
      strFromU8(xml),
      "application/xml",
    );
    text = Array.from(
      doc.getElementsByTagNameNS("*", "p"),
      (p) => p.textContent,
    ).join("\n");
  } else if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdf.getDocument({ data });
    try {
      const doc = await task.promise;
      if (doc.numPages > 25) throw Error("Choose a PDF with up to 25 pages.");
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text +=
          content.items
            .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
            .join("") + "\n";
      }
    } finally {
      await task.destroy();
    }
  } else throw Error("Choose a PDF, DOCX or TXT file.");
  if (!text.trim())
    throw Error(
      "No readable text found. For scanned resumes, paste the text instead.",
    );
  if (text.length > 50000) throw Error("Please paste up to 50,000 characters.");
  return text.trim();
}
