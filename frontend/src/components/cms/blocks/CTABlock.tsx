import React from 'react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface CTABlockProps {
    data: {
        title: string;
        text?: string;
        button_text: string;
        button_link: string;
        bg_image?: string;
        style?: 'simple' | 'card' | 'banner' | 'gold';
        /** Second, quieter button. Gold band only. */
        button2_text?: string;
        button2_link?: string;
    };
}

export default function CTABlock({ data }: CTABlockProps) {
    const {
        title,
        text,
        button_text,
        button_link,
        bg_image,
        style = 'banner',
        button2_text,
        button2_link,
    } = data;

    if (style === 'gold') {
        const pill = "inline-block rounded-full px-[1.375rem] py-3.5 text-[1.0625rem] font-bold leading-normal transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#140152] md:px-[1.625rem]";
        return (
            <section className="bg-[#f5bb00] py-14 text-[#140152] md:py-[4.75rem]" style={{ fontFamily: 'var(--font-heading)' }}>
                <div className="mx-auto flex max-w-[72rem] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:gap-9 md:px-6">
                    <div>
                        <h2 className="text-[clamp(2.25rem,4.4vw,3.75rem)] font-black leading-none tracking-[-0.04em]">{title}</h2>
                        {text && <p className="mt-3 text-xl font-medium text-[#2a1270]" style={{ fontFamily: 'inherit' }}>{text}</p>}
                    </div>
                    <div className="flex flex-wrap gap-3 md:shrink-0">
                        <Link href={button_link} className={cn(pill, "bg-[#140152] text-white hover:bg-[#2a0f8f]")}>{button_text}</Link>
                        {button2_text && button2_link && (
                            <Link href={button2_link} className={cn(pill, "shadow-[inset_0_0_0_2px_#140152] hover:bg-[#140152] hover:text-white")}>{button2_text}</Link>
                        )}
                    </div>
                </div>
            </section>
        );
    }

    if (style === 'simple') {
        return (
            <section className="py-20 bg-white">
                <div className="container mx-auto px-4 text-center">
                    <h2 className="text-3xl font-bold mb-6 text-[#140152]">{title}</h2>
                    {text && <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">{text}</p>}
                    <Button asChild size="lg" className="bg-[#140152] hover:bg-blue-900">
                        <Link href={button_link}>{button_text}</Link>
                    </Button>
                </div>
            </section>
        );
    }

    return (
        <section className="py-20">
            <div className="container mx-auto px-4">
                <div className="relative rounded-2xl overflow-hidden bg-[#140152] text-white p-12 text-center md:text-left md:flex items-center justify-between gap-8">
                    {bg_image && (
                        <div
                            className="absolute inset-0 z-0 opacity-20 bg-cover bg-center"
                            style={{ backgroundImage: `url(${bg_image})` }}
                        />
                    )}

                    <div className="relative z-10 max-w-2xl">
                        <h2 className="text-3xl md:text-4xl font-bold mb-4">{title}</h2>
                        {text && <p className="text-lg text-blue-100">{text}</p>}
                    </div>

                    <div className="relative z-10 mt-8 md:mt-0 flex-shrink-0">
                        <Button asChild size="lg" className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold h-12 px-8">
                            <Link href={button_link}>{button_text}</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </section>
    );
}
