
import * as pdfjsLib from 'pdfjs-dist';

// Configure the worker to match the API version (5.4.530)
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.530/build/pdf.worker.min.mjs';

export const convertPdfToImages = async (file: File): Promise<{ images: string[], width: number, height: number }[]> => {
  const arrayBuffer = await file.arrayBuffer();
  
  if (arrayBuffer.byteLength === 0) {
    throw new Error("The PDF file is empty, i.e. its size is zero bytes.");
  }

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: { images: string[], width: number, height: number }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    // Optimized scale: 1.6 is usually perfect for Gemini Flash OCR while keeping file size down
    const viewport = page.getViewport({ scale: 1.6 }); 
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) continue;
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/png');
    
    pages.push({
      images: [dataUrl],
      width: viewport.width,
      height: viewport.height
    });
  }

  return pages;
};
