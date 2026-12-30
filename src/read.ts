import type { Worker } from "tesseract.js";
export async function extract(
  file: File,
  status: (message: string) => void,
  signal: AbortSignal,
) {
  let scanned = 0;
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
    let worker: Worker | undefined;
    let pageIndex = 0;
    const cancel = () => {
      void worker?.terminate();
      void task.destroy();
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const doc = await task.promise;
      if (doc.numPages > 25) throw Error("Choose a PDF with up to 25 pages.");
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        pageIndex = i;
        status("Reading page " + i + " of " + doc.numPages);
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        let layer =
          content.items
            .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
            .join("") + "\n";
        if (layer.replace(/[^\p{L}\p{N}]/gu, "").length < 25) {
          const prefix = "Scanning page " + i + " of " + doc.numPages;
          status(prefix + " · Preparing OCR…");
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(3, 2600 / Math.max(base.width, base.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          try {
            await page.render({ canvas, viewport, background: "white" })
              .promise;
            if (!worker) {
              const { createWorker, OEM } = await import("tesseract.js");
              const root = location.origin + "/ocr";
              worker = await createWorker("eng", OEM.LSTM_ONLY, {
                langPath: root,
                workerPath: root + "/worker.min.js",
                corePath: root,
                workerBlobURL: false,
                logger: (m) => {
                  if (!signal.aborted && m.status === "recognizing text")
                    status(
                      "Scanning page " +
                        pageIndex +
                        " of " +
                        doc.numPages +
                        " · " +
                        Math.round(m.progress * 100) +
                        "%",
                    );
                },
              });
            }
            signal.throwIfAborted();
            const result = await worker.recognize(canvas);
            if (result.data.text.trim().length > layer.trim().length) {
              layer = result.data.text + "\n";
              scanned++;
            }
          } finally {
            canvas.width = canvas.height = 0;
          }
        }
        text += layer;
        page.cleanup();
      }
    } catch (e) {
      if (e instanceof Error && e.name === "PasswordException")
        throw Error("This PDF is password-protected. Choose an unlocked copy.");
      throw e;
    } finally {
      signal.removeEventListener("abort", cancel);
      await worker?.terminate();
      await task.destroy();
    }
  } else throw Error("Choose a PDF, DOCX or TXT file.");
  if (!text.trim())
    throw Error(
      "No text detected. Try a clearer, upright scan or paste your resume.",
    );
  if (text.length > 50000) throw Error("Please paste up to 50,000 characters.");
  return { text: text.trim(), scanned };
}
