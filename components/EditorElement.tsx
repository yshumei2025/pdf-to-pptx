
import React, { useState, useEffect } from 'react';
import { SlideElement, ElementType } from '../types';

interface EditorElementProps {
  element: SlideElement;
  onUpdate: (id: string, newContent: string) => void;
  bgImage: string;
}

const EditorElement: React.FC<EditorElementProps> = ({ element, onUpdate, bgImage }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(element.content);

  useEffect(() => {
    setValue(element.content);
  }, [element.content]);

  // CSS windowing ensures we see the exact part of the original slide for icons/figures
  const visualCropStyle: React.CSSProperties = {
    backgroundImage: `url(${bgImage})`,
    backgroundSize: `${100 / (element.w / 100)}% ${100 / (element.h / 100)}%`,
    backgroundPosition: `${element.x / (100 - element.w) * 100}% ${element.y / (100 - element.h) * 100}%`,
    backgroundRepeat: 'no-repeat',
  };

  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    zIndex: isEditing ? 1000 : element.zIndex,
    fontSize: `${element.fontSize}px`,
    color: element.color,
    fontWeight: element.fontWeight,
    textAlign: element.textAlign,
    backgroundColor: isEditing ? 'rgba(255, 255, 255, 1)' : element.backgroundColor,
    border: isEditing ? '2px solid #6366f1' : '1px dashed transparent',
    boxShadow: isEditing ? '0 10px 30px rgba(0,0,0,0.1)' : 'none',
    transition: 'border 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const handleBlur = () => {
    setIsEditing(false);
    onUpdate(element.id, value);
  };

  if (element.type === ElementType.FIGURE || element.type === ElementType.TABLE) {
    return (
      <div 
        style={{ ...baseStyle, ...visualCropStyle }} 
        className="group cursor-move hover:border-indigo-400 hover:border-solid"
        title={`${element.type}`}
      >
        <div className="opacity-0 group-hover:opacity-100 absolute bottom-0 right-0 bg-indigo-600 text-white text-[7px] px-1 font-black uppercase tracking-widest z-10 transition-opacity">
          {element.type}
        </div>
      </div>
    );
  }

  return (
    <div 
      style={baseStyle} 
      className={`group cursor-text hover:border-indigo-300 hover:border-solid`}
      onClick={() => setIsEditing(true)}
    >
      {isEditing ? (
        <textarea
          autoFocus
          className="w-full h-full resize-none outline-none border-none bg-white p-1 leading-normal"
          style={{ 
            fontSize: 'inherit', 
            fontWeight: 'inherit', 
            color: 'inherit', 
            textAlign: 'inherit',
            fontFamily: 'inherit'
          }}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleBlur}
        />
      ) : (
        <div className="w-full h-full whitespace-pre-wrap break-words p-1 leading-normal">
          {value}
        </div>
      )}
      
      {!isEditing && (
        <div className="opacity-0 group-hover:opacity-100 absolute -top-4 right-0 bg-slate-900 text-white text-[7px] px-1.5 rounded-sm z-20 pointer-events-none font-bold uppercase tracking-widest">
          Edit
        </div>
      )}
    </div>
  );
};

export default EditorElement;
