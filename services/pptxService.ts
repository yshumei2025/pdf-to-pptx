
import pptxgen from "pptxgenjs";
import { SlidePage, ElementType, SlideElement } from "../types";

/**
 * Helper to crop an image from a base64 source using a hidden canvas
 */
const cropImage = (base64: string, element: SlideElement): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(base64);
        return;
      }

      const sx = (element.x / 100) * img.width;
      const sy = (element.y / 100) * img.height;
      const sw = (element.w / 100) * img.width;
      const sh = (element.h / 100) * img.height;

      canvas.width = sw;
      canvas.height = sh;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = base64;
  });
};

export const generatePptx = async (pages: SlidePage[]) => {
  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_16x9';

  for (const page of pages) {
    const slide = pptx.addSlide();
    
    // Sort by Z-index to maintain proper layering
    const sortedElements = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);

    for (const el of sortedElements) {
      const commonOptions: any = {
        x: `${el.x}%`,
        y: `${el.y}%`,
        w: `${el.w}%`,
        h: `${el.h}%`,
      };

      if (el.type === ElementType.FIGURE || el.type === ElementType.TABLE) {
        try {
          const croppedBase64 = await cropImage(page.originalImage, el);
          slide.addImage({
            data: croppedBase64,
            ...commonOptions
          });
        } catch (e) {
          slide.addShape(pptx.ShapeType.rect, { ...commonOptions, fill: { color: 'EEEEEE' } });
        }
      } else {
        // Precise text options to prevent overlapping
        const textOptions: any = {
          ...commonOptions,
          fontSize: el.fontSize ? Math.round(el.fontSize * 0.8) : 14,
          color: el.color?.replace('#', '') || '000000',
          bold: el.fontWeight === 'bold' || el.type === ElementType.TITLE,
          align: el.textAlign || 'left',
          valign: 'middle',
          shrinkText: true, 
          wrap: true,
          margin: 0,
        };

        if (el.backgroundColor && el.backgroundColor !== 'transparent') {
            textOptions.fill = { color: el.backgroundColor.replace('#', '') };
        }

        slide.addText(el.content, textOptions);
      }
    }
  }

  return pptx.writeFile({ fileName: `NoteSlide_HighRes_${new Date().getTime()}.pptx` });
};
