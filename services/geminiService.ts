
import { GoogleGenAI, Type } from "@google/genai";
import { SlideElement, ElementType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const extractLayoutFromImage = async (base64Image: string, retries = 3, delay = 2000): Promise<SlideElement[]> => {
  const model = "gemini-3-flash-preview";
  const cleanBase64 = base64Image.split(',')[1] || base64Image;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: "image/png",
                data: cleanBase64,
              },
            },
            {
              text: `You are a world-class presentation designer and layout analyst. Your goal is to deconstruct this slide into a set of perfectly positioned, non-overlapping editable components.

              CRITICAL INSTRUCTIONS:
              1. **Spatial Precision**: Use a 0-1000 coordinate system [ymin, xmin, ymax, xmax]. 
              2. **Text Fragmentation**: If a text element (like a title) is followed by a label with a different size or color (like '(Asset Gap)'), they MUST be in SEPARATE bounding boxes to prevent overlapping. DO NOT group disparate styles into one box.
              3. **No Overlap**: Ensure boxes for different items (icons, titles, body text) do not overlap each other.
              4. **Identify Figures**: Detect icons, charts, and logos. Mark them as 'figure'. For 'content', give them a short internal ID (e.g., 'icon_database').
              5. **Styling**: Extract exact font sizes (pt), hex colors, and font weights ('bold' or 'normal'). Use 'z_index' starting from 1 (lowest) to 10 (highest) to indicate layers.
              6. **Table Detection**: If a grid structure exists, mark it as 'table'.
              
              Analyze the slide carefully. Output valid JSON.`,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              elements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, enum: Object.values(ElementType) },
                    content: { type: Type.STRING },
                    box_2d: { 
                        type: Type.ARRAY, 
                        items: { type: Type.NUMBER },
                        description: "[ymin, xmin, ymax, xmax] scaled 0-1000"
                    },
                    font_size: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                    font_weight: { type: Type.STRING },
                    text_align: { type: Type.STRING, enum: ["left", "center", "right", "justify"] },
                    z_index: { type: Type.NUMBER },
                    background_color: { type: Type.STRING }
                  },
                  required: ["type", "content", "box_2d", "z_index"]
                }
              }
            }
          }
        }
      });

      const text = response.text || '{"elements": []}';
      const rawResult = JSON.parse(text);
      return (rawResult.elements || []).map((el: any, index: number) => {
        const [ymin, xmin, ymax, xmax] = el.box_2d;
        return {
          id: `el-${index}-${Date.now()}`,
          type: el.type as ElementType,
          content: el.content,
          x: xmin / 10,
          y: ymin / 10,
          w: (xmax - xmin) / 10,
          h: (ymax - ymin) / 10,
          zIndex: el.z_index || index,
          fontSize: el.font_size || (el.type === 'title' ? 24 : 14),
          color: el.color || "#000000",
          fontWeight: el.font_weight || (el.type === 'title' ? 'bold' : 'normal'),
          textAlign: el.text_align || 'left',
          backgroundColor: el.background_color || 'transparent'
        };
      });

    } catch (error: any) {
      const isRateLimit = error?.message?.includes('429') || error?.status === 429;
      const isRetryableError = isRateLimit || error?.status >= 500;

      if (attempt < retries && isRetryableError) {
        console.warn(`Gemini API Error (Attempt ${attempt + 1}/${retries + 1}): ${error.message}. Retrying in ${delay}ms...`);
        await sleep(delay);
        delay *= 2; 
        continue;
      }
      throw error;
    }
  }
  return [];
};
