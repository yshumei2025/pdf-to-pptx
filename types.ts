
export enum ElementType {
  TITLE = 'title',
  TEXT = 'text',
  FORMULA = 'formula',
  FIGURE = 'figure',
  TABLE = 'table',
  BACKGROUND = 'background'
}

export interface SlideElement {
  id: string;
  type: ElementType;
  content: string;
  x: number; // Percent of slide width (0-100)
  y: number; // Percent of slide height (0-100)
  w: number; // Percent width
  h: number; // Percent height
  zIndex: number;
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  fontWeight?: string | number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
}

export interface SlidePage {
  pageNumber: number;
  originalImage: string; // Base64
  elements: SlideElement[];
  width: number;
  height: number;
}

export interface ProcessingStatus {
  total: number;
  current: number;
  message: string;
}
