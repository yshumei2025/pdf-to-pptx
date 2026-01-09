
import React, { useState, useCallback, useRef } from 'react';
import { FileUp, Download, Sparkles, Loader2, RefreshCcw, Layers, FileText, Square, AlertCircle, RotateCcw, Zap } from 'lucide-react';
import { convertPdfToImages } from './services/pdfService';
import { extractLayoutFromImage } from './services/geminiService';
import { generatePptx } from './services/pptxService';
import { SlidePage, ProcessingStatus } from './types';
import EditorElement from './components/EditorElement';

const App: React.FC = () => {
  const [pages, setPages] = useState<SlidePage[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<ProcessingStatus | null>(null);
  
  const stopProcessingRef = useRef(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0) {
      alert("The selected PDF file is empty (0 bytes). Please upload a valid document.");
      e.target.value = '';
      return;
    }

    try {
      setIsProcessing(true);
      stopProcessingRef.current = false;
      setStatus({ current: 0, total: 0, message: "Parsing PDF Document..." });

      const pdfImages = await convertPdfToImages(file);
      
      if (!pdfImages || pdfImages.length === 0) {
        throw new Error("No pages could be extracted from this PDF.");
      }

      const totalPages = pdfImages.length;
      setStatus({ current: 0, total: totalPages, message: "Initializing High-Precision AI Analysis..." });

      const processedPages: SlidePage[] = new Array(totalPages);
      const concurrencyLimit = 2; // Reduced slightly to avoid immediate quota hit on free tier
      const queue = Array.from({ length: totalPages }, (_, i) => i);
      let completedCount = 0;

      const processSlide = async (index: number) => {
        if (stopProcessingRef.current) return;

        try {
          const originalImage = pdfImages[index].images[0];
          const elements = await extractLayoutFromImage(originalImage);

          processedPages[index] = {
            pageNumber: index + 1,
            originalImage,
            elements,
            width: pdfImages[index].width,
            height: pdfImages[index].height
          };

          completedCount++;
          setStatus(prev => ({ 
              ...prev!, 
              current: completedCount, 
              message: `Extracting Layout: ${completedCount} of ${totalPages} done...` 
          }));
        } catch (err: any) {
          if (err?.message?.includes('429')) {
             setStatus(prev => prev ? { ...prev, message: "Rate limit reached. Waiting for quota to refresh..." } : null);
             // Re-throw to trigger retry if the service didn't handle it, or just fail this slide
             throw err;
          }
          throw err;
        }
      };

      const workers = Array(Math.min(concurrencyLimit, totalPages)).fill(null).map(async () => {
        while (queue.length > 0 && !stopProcessingRef.current) {
          const index = queue.shift();
          if (index !== undefined) {
            try {
              await processSlide(index);
            } catch (e) {
              console.error(`Slide ${index + 1} failed permanently:`, e);
              // We could decide to skip it or stop entirely. Let's stop to be safe if it's a real error.
              if (!stopProcessingRef.current) {
                stopProcessingRef.current = true;
                throw e;
              }
            }
          }
        }
      });

      await Promise.all(workers);

      const finalPages = processedPages.filter(p => p !== undefined);
      if (finalPages.length === 0 && !stopProcessingRef.current) {
        throw new Error("No slides were successfully processed.");
      }
      setPages(finalPages);
      setCurrentIndex(0);
    } catch (error: any) {
      console.error(error);
      const errorMessage = error?.message || "";
      if (errorMessage.includes("429")) {
        alert("The API quota has been exceeded. Please try again in a few minutes or use a different API key if possible.");
      } else {
        alert(`Error: ${errorMessage || "Unknown error during processing"}.`);
      }
    } finally {
      setIsProcessing(false);
      setStatus(null);
      stopProcessingRef.current = false;
      if (e.target) e.target.value = '';
    }
  };

  const handleInterrupt = () => {
    stopProcessingRef.current = true;
    setStatus(prev => prev ? { ...prev, message: "Interrupting... finalizing current slides." } : null);
  };

  const handleReset = () => {
    if (pages.length > 0 && !window.confirm("Are you sure you want to reset? All current edits will be lost.")) {
      return;
    }
    setPages([]);
    setCurrentIndex(0);
    setStatus(null);
  };

  const handleUpdateElement = (elementId: string, newContent: string) => {
    setPages(prev => prev.map((page, pIdx) => {
      if (pIdx !== currentIndex) return page;
      return {
        ...page,
        elements: page.elements.map(el => 
          el.id === elementId ? { ...el, content: newContent } : el
        )
      };
    }));
  };

  const downloadPptx = async () => {
    if (pages.length === 0) return;
    try {
      await generatePptx(pages);
    } catch (e) {
      console.error(e);
      alert("Error generating PPTX.");
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden text-slate-900">
      <header className="h-16 border-b bg-white flex items-center justify-between px-6 shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100">
            <Layers size={22} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none tracking-tight text-slate-800">NoteSlide Pro</h1>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mt-1">AI-Powered Deck Re-Editor</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {pages.length > 0 && (
            <>
              <button 
                onClick={handleReset}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 px-4 py-2 rounded-xl font-bold text-sm transition-all hover:bg-slate-50"
              >
                <RotateCcw size={16} />
                Reset
              </button>
              <button 
                onClick={downloadPptx}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg shadow-indigo-100 active:scale-95"
              >
                <Download size={18} />
                Export PPTX
              </button>
            </>
          )}
          
          <label className="flex items-center gap-2 cursor-pointer bg-slate-900 hover:bg-black text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-xl active:scale-95">
            <FileUp size={18} />
            {pages.length > 0 ? "New Deck" : "Upload Slide PDF"}
            <input type="file" className="hidden" accept=".pdf" onChange={handleFileUpload} disabled={isProcessing} />
          </label>
        </div>
      </header>

      <main className="flex-1 flex bg-slate-100 overflow-hidden relative">
        {isProcessing && (
          <div className="absolute inset-0 z-[100] glass flex items-center justify-center flex-col gap-6 animate-in fade-in duration-500">
            <div className="relative">
              <div className="absolute inset-[-24px] rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
              <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-2xl relative z-10">
                 <Zap className="text-indigo-600 fill-indigo-50" size={40} />
              </div>
            </div>
            <div className="text-center flex flex-col items-center px-6 max-w-md">
              <h2 className="text-2xl font-black text-slate-800 mb-2 tracking-tight">{status?.message}</h2>
              {status?.total ? (
                <>
                  <div className="w-80 h-4 bg-slate-200 rounded-full overflow-hidden mt-2 relative border border-white">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-500 bg-[length:200%_100%] animate-[gradient_2s_linear_infinite] transition-all duration-700 ease-out shadow-[0_0_10px_rgba(79,70,229,0.4)]" 
                      style={{ width: `${(status.current / status.total) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-4 font-bold uppercase tracking-widest opacity-60">
                    {status.message.includes("Rate limit") ? "Waiting for quota refresh..." : "High-Performance AI Processing"}
                  </p>
                  <button 
                    onClick={handleInterrupt}
                    className="mt-10 flex items-center gap-2 text-slate-400 hover:text-red-500 font-bold text-xs uppercase tracking-widest px-6 py-3 rounded-2xl hover:bg-red-50 transition-all border border-transparent hover:border-red-100"
                  >
                    <Square size={14} fill="currentColor" />
                    Stop Processing
                  </button>
                </>
              ) : null}
            </div>
          </div>
        )}

        {pages.length === 0 && !isProcessing ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center animate-in zoom-in-95 duration-700">
             <div className="w-28 h-28 bg-white rounded-[2rem] flex items-center justify-center text-indigo-600 mb-8 shadow-2xl shadow-indigo-100/50 relative">
                <FileText size={52} />
                <div className="absolute -top-2 -right-2 w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white border-4 border-slate-50">
                  <Sparkles size={18} />
                </div>
             </div>
             <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tight max-w-2xl">Static Slides to Editable Content in Seconds</h2>
             <p className="text-slate-500 max-w-lg mb-12 text-lg leading-relaxed font-medium">
               NotebookLM output is just a PDF of images. NoteSlide Pro uses advanced Gemini Vision to recreate your deck with editable text and assets.
             </p>
             <label className="group flex items-center gap-3 cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white px-12 py-6 rounded-2xl font-black text-xl transition-all shadow-2xl shadow-indigo-200 hover:-translate-y-1 active:translate-y-0 active:shadow-lg">
                <Zap size={28} className="group-hover:animate-pulse" />
                Start Conversion
                <input type="file" className="hidden" accept=".pdf" onChange={handleFileUpload} />
             </label>
             <div className="mt-20 grid grid-cols-3 gap-12 text-slate-400 font-bold text-xs uppercase tracking-[0.2em]">
               <div className="flex flex-col items-center gap-3"><div className="w-12 h-12 rounded-full border-2 border-slate-200 flex items-center justify-center"><Sparkles size={20} /></div> Precise OCR</div>
               <div className="flex flex-col items-center gap-3"><div className="w-12 h-12 rounded-full border-2 border-slate-200 flex items-center justify-center"><Zap size={20} /></div> Parallel AI</div>
               <div className="flex flex-col items-center gap-3"><div className="w-12 h-12 rounded-full border-2 border-slate-200 flex items-center justify-center"><Download size={20} /></div> PPTX Export</div>
             </div>
          </div>
        ) : (
          <>
            <div className="w-72 border-r bg-white/80 backdrop-blur-sm overflow-y-auto p-5 flex flex-col gap-5 shrink-0 shadow-xl z-10">
              <div className="flex items-center justify-between px-2 mb-1">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Deck Slides</h3>
                <span className="text-[10px] bg-indigo-600 text-white font-black px-2 py-0.5 rounded-full shadow-lg shadow-indigo-100">{pages.length}</span>
              </div>
              <div className="flex flex-col gap-4">
                {pages.map((page, idx) => (
                  <button 
                    key={idx}
                    onClick={() => setCurrentIndex(idx)}
                    className={`relative aspect-video rounded-2xl overflow-hidden border-2 transition-all group ${currentIndex === idx ? 'border-indigo-600 ring-4 ring-indigo-50 shadow-2xl' : 'border-white hover:border-slate-200 shadow-sm'}`}
                  >
                    <img src={page.originalImage} className="w-full h-full object-cover" alt={`Page ${idx + 1}`} />
                    <div className={`absolute bottom-3 left-3 px-2 py-1 rounded-lg text-[10px] font-black ${currentIndex === idx ? 'bg-indigo-600 text-white' : 'bg-black/40 text-white backdrop-blur-sm'}`}>
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    {currentIndex !== idx && (
                        <div className="absolute inset-0 bg-indigo-600/0 group-hover:bg-indigo-600/5 transition-all" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col p-10 overflow-hidden relative">
               <div className="flex-1 relative flex items-center justify-center">
                 <div className="relative shadow-[0_32px_64px_-16px_rgba(0,0,0,0.15)] bg-white border border-slate-200 max-w-full max-h-full overflow-hidden rounded-[1.5rem]" 
                      style={{ aspectRatio: '16/9', width: '100%' }}>
                   
                   {/* Ghost Background: Used for layout reference, hidden slightly */}
                   <img 
                    src={pages[currentIndex]?.originalImage} 
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-10"
                    alt="Layout Guide"
                   />

                   <div className="absolute inset-0 w-full h-full">
                     {pages[currentIndex]?.elements
                        .sort((a, b) => a.zIndex - b.zIndex)
                        .map((element) => (
                       <EditorElement 
                        key={element.id} 
                        element={element} 
                        bgImage={pages[currentIndex].originalImage}
                        onUpdate={handleUpdateElement} 
                       />
                     ))}
                   </div>
                 </div>

                 <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-white border border-slate-100 text-slate-800 px-6 py-3 rounded-full text-xs font-black flex items-center gap-3 shadow-[0_20px_40px_rgba(0,0,0,0.1)] uppercase tracking-widest">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    Layout Extracted: High Precision
                 </div>
               </div>

               <div className="h-24 flex items-center justify-between mt-6 px-4">
                  <div className="flex flex-col">
                    <span className="text-xl font-black text-slate-900 tracking-tight">Slide {currentIndex + 1}</span>
                    <span className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-1">Select any element to modify content</span>
                  </div>
                  <div className="flex items-center gap-4 bg-white p-2 rounded-2xl shadow-sm border border-slate-100">
                    <button 
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentIndex(prev => prev - 1)}
                      className="w-12 h-12 rounded-xl flex items-center justify-center hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all text-slate-600"
                    >
                      <RotateCcw size={20} className="-scale-x-100" />
                    </button>
                    <div className="w-px h-6 bg-slate-100" />
                    <button 
                      disabled={currentIndex === pages.length - 1}
                      onClick={() => setCurrentIndex(prev => prev + 1)}
                      className="w-12 h-12 rounded-xl flex items-center justify-center hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all text-slate-600"
                    >
                      <RotateCcw size={20} />
                    </button>
                  </div>
                  <div className="w-56 flex justify-end">
                    <div className="bg-indigo-50 text-indigo-600 text-[10px] font-black px-4 py-2 rounded-xl uppercase tracking-widest">
                       16:9 Standard Ratio
                    </div>
                  </div>
               </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default App;
