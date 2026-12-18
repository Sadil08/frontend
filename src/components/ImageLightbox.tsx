"use client";

import React, { useState, useCallback } from 'react';
import { Sheet } from '@/ui/v2';

interface ImageLightboxProps {
    src: string;
    alt: string;
    className?: string;
    style?: React.CSSProperties;
    onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

/**
 * An image that opens full size in a dialog. The thumbnail is a real button (keyboard and screen reader friendly);
 * the dialog traps focus, closes with Escape and returns focus to the thumbnail.
 */
export const ImageLightbox: React.FC<ImageLightboxProps> = ({ src, alt, className = '', style, onError }) => {
    const [isOpen, setIsOpen] = useState(false);
    const openLightbox = useCallback(() => setIsOpen(true), []);
    const closeLightbox = useCallback(() => setIsOpen(false), []);

    return (
        <>
            <button type="button" onClick={openLightbox} className="v2-focus inline-block max-w-full rounded-t-md" aria-label={`Enlarge image: ${alt}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className={className} style={style} onError={onError} />
            </button>
            <Sheet open={isOpen} onClose={closeLightbox} title={alt}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={alt} className="mx-auto max-h-[70dvh] max-w-full object-contain" />
            </Sheet>
        </>
    );
};
