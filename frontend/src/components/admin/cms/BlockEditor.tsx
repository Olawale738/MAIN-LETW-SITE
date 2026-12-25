import React, { useState } from 'react';
import { Block } from '@/lib/api';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronUp, ChevronDown, Trash2, GripVertical, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

// Editors
import HeroEditor from './editors/HeroEditor';
import HeroSliderEditor from './editors/HeroSliderEditor';
import ContentEditor from './editors/ContentEditor';
import ImageEditor from './editors/ImageEditor';
import FeaturesEditor from './editors/FeaturesEditor';
import CTAEditor from './editors/CTAEditor';
import StatsEditor from './editors/StatsEditor';
import TestimoniesEditor from './editors/TestimoniesEditor';
import ScriptureEditor from './editors/ScriptureEditor';
import ServiceTimesEditor from './editors/ServiceTimesEditor';
import VideoEditor from './editors/VideoEditor';
import GalleryEditor from './editors/GalleryEditor';
import NewsletterEditor from './editors/NewsletterEditor';
import ScriptureMarqueeEditor from './editors/ScriptureMarqueeEditor';
import TimelineEditor from './editors/TimelineEditor';
import StatementEditor from './editors/StatementEditor';
import SundayWindowsEditor from './editors/SundayWindowsEditor';
import SermonNotesEditor from './editors/SermonNotesEditor';
import FounderCardEditor from './editors/FounderCardEditor';
import AboutEditor from './editors/AboutEditor';
import { ABOUT_TYPES } from '@/lib/aboutPage';

interface BlockEditorProps {
    block: Block;
    index: number;
    isFirst: boolean;
    isLast: boolean;
    onUpdate: (data: any) => void;
    onRemove: () => void;
    onMove: (direction: 'up' | 'down') => void;
}

const EDITOR_COMPONENTS: Record<string, React.FC<any>> = {
    hero: HeroEditor,
    'hero-slider': HeroSliderEditor,
    content: ContentEditor,
    image: ImageEditor,
    features: FeaturesEditor,
    cta: CTAEditor,
    stats: StatsEditor,
    testimonies: TestimoniesEditor,
    scripture: ScriptureEditor,
    'service-times': ServiceTimesEditor,
    video: VideoEditor,
    gallery: GalleryEditor,
    newsletter: NewsletterEditor,
    'scripture-marquee': ScriptureMarqueeEditor,
    timeline: TimelineEditor,
    statement: StatementEditor,
    'sunday-windows': SundayWindowsEditor,
    'sermon-notes': SermonNotesEditor,
    'founder-card': FounderCardEditor,
    ...Object.fromEntries(ABOUT_TYPES.map(type => [type, (props: Omit<React.ComponentProps<typeof AboutEditor>, 'type'>) => <AboutEditor {...props} type={type} />])),
};

export default function BlockEditor({
    block,
    index,
    isFirst,
    isLast,
    onUpdate,
    onRemove,
    onMove
}: BlockEditorProps) {
    const [expanded, setExpanded] = useState(false); // Default collapsed for better overview

    const EditorComponent = EDITOR_COMPONENTS[block.type];

    return (
        <Card className={cn("border-l-4 transition-all", expanded ? "border-l-[#140152] ring-1 ring-blue-100" : "border-l-gray-300 hover:border-l-gray-400")}>
            <CardHeader className="py-3 px-4 flex flex-row items-center justify-between gap-2 bg-gray-50/50 rounded-t-xl">
                <div className="flex min-w-0 flex-1 items-center gap-3 cursor-pointer" onClick={() => setExpanded(!expanded)}>
                    <div className="bg-white p-1.5 rounded-md border shadow-sm">
                        <GripVertical className="w-4 h-4 text-gray-400" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2">
                            <span className="font-semibold text-sm uppercase text-gray-500">Section {index + 1}</span>
                            <Badge variant="secondary" className="uppercase text-[10px] tracking-wider">{block.type}</Badge>
                        </div>
                        {/* Preview of content if collapsed */}
                        {!expanded && (block.data.title || block.data.content) && (
                            <p className="text-xs text-gray-400 truncate max-w-[300px] mt-0.5">
                                {block.data.title || block.data.content?.replace(/<[^>]*>?/gm, '').substring(0, 50)}...
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex shrink-0 items-center sm:gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onMove('up')} disabled={isFirst}>
                        <ChevronUp className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onMove('down')} disabled={isLast}>
                        <ChevronDown className="w-4 h-4" />
                    </Button>
                    <div className="w-px h-4 bg-gray-300 mx-1" />
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600" onClick={() => setExpanded(!expanded)}>
                        {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50" onClick={onRemove}>
                        <Trash2 className="w-4 h-4" />
                    </Button>
                </div>
            </CardHeader>

            {expanded && (
                <CardContent className="p-4 sm:p-6 border-t bg-white rounded-b-xl animate-in slide-in-from-top-2 duration-200">
                    {EditorComponent ? (
                        <EditorComponent
                            data={block.data}
                            onChange={onUpdate}
                        />
                    ) : (
                        <div className="text-center py-8 text-gray-400">
                            Editor for {block.type} not implemented yet.
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    );
}
