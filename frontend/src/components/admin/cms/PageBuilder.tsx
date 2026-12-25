import React from 'react';
import { Block, BlockType } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Plus, GripVertical } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import BlockEditor from './BlockEditor';
import { cn } from '@/lib/utils';
import { WELCOME_STATEMENT } from '@/lib/cmsUpgrade';
import { SERMON_NOTES, SUNDAY_WINDOWS } from '@/lib/sundayBlocks';
import { ABOUT, type AboutType } from '@/lib/aboutPage';

interface PageBuilderProps {
    blocks: Block[];
    onChange: (blocks: Block[]) => void;
}

const BLOCK_TYPES: { type: BlockType; label: string }[] = [
    { type: 'hero', label: 'Hero Section' },
    { type: 'hero-slider', label: '🎬 Hero Slider (Carousel)' },
    { type: 'content', label: 'Content (Text/HTML)' },
    { type: 'statement', label: 'Who We Are (Big Words + Moving Light)' },
    { type: 'sunday-windows', label: 'Church Windows (What a Sunday Is Like)' },
    { type: 'sermon-notes', label: 'Sermon Notes (A Sheet to Write On)' },
    { type: 'features', label: 'Features (Grid)' },
    { type: 'image', label: 'Image' },
    { type: 'gallery', label: '🖼️ Photo Gallery' },
    { type: 'video', label: '▶️ Welcome Video (YouTube / Vimeo)' },
    { type: 'service-times', label: '⛪ Service Times' },
    { type: 'newsletter', label: '✉️ Newsletter Signup' },
    { type: 'scripture-marquee', label: '✨ Word of the Day (Rotating Verses)' },
    { type: 'cta', label: 'Call to Action' },
    { type: 'stats', label: '📊 Stats Counter' },
    { type: 'testimonies', label: '💬 Testimonies / Quotes' },
    { type: 'scripture', label: '📖 Scripture Verse' },
    { type: 'timeline', label: '🕰️ Story Timeline (Milestones)' },
    { type: 'founder-card', label: '🙏 Founder / Leader Card (photo + bio)' },
    { type: 'about-town', label: 'About: Our Story (A Town That Lights Up)' },
    { type: 'about-founder', label: 'About: The Founder' },
    { type: 'about-why', label: 'About: Why We Exist (Big Words)' },
    { type: 'about-window', label: 'About: What Defines Us (A Lit Window)' },
    { type: 'about-beliefs', label: 'About: What We Believe' },
    { type: 'about-together', label: 'About: Bible Verse Beside a Photo' },
    { type: 'about-come', label: 'About: Come and See (Gold)' },
];

export default function PageBuilder({ blocks, onChange }: PageBuilderProps) {

    const addBlock = (type: BlockType) => {
        const newBlock: Block = {
            id: crypto.randomUUID(),
            type,
            data: getDefaultData(type),
        };
        onChange([...blocks, newBlock]);
    };

    const updateBlock = (id: string, data: any) => {
        const newBlocks = blocks.map(b => b.id === id ? { ...b, data } : b);
        onChange(newBlocks);
    };

    const removeBlock = (id: string) => {
        onChange(blocks.filter(b => b.id !== id));
    };

    const moveBlock = (index: number, direction: 'up' | 'down') => {
        if ((direction === 'up' && index === 0) || (direction === 'down' && index === blocks.length - 1)) {
            return;
        }
        const newBlocks = [...blocks];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        [newBlocks[index], newBlocks[targetIndex]] = [newBlocks[targetIndex], newBlocks[index]];
        onChange(newBlocks);
    };

    const getDefaultData = (type: BlockType) => {
        switch (type) {
            case 'hero': return { title: 'New Hero Section', align: 'center', bg_image: '', cta_text: '', cta_link: '' };
            case 'hero-slider': return {
                autoplay: true, interval: 6, height: 'tall',
                slides: [
                    { eyebrow: 'Welcome Home', title: 'Welcome to <span style="color:#f5bb00;">Our Church</span>', subtitle: 'Add a compelling subtitle here.', bg_image: '/9.png', cta_text: 'Plan to Become Our Member', cta_link: '/join', cta2_text: 'Watch Live', cta2_link: '/live', align: 'center' },
                ],
            };
            case 'content': return { content: '<p>Enter content here...</p>', width: 'standard', padding: 'medium' };
            case 'features': return { features: [{ title: 'Feature 1', description: 'Description' }], columns: 3, style: 'cards' };
            case 'image': return { image: '', width: 'standard', aspect_ratio: '16:9' };
            case 'cta': return { title: 'Ready to get started?', button_text: 'Click Here', button_link: '#', style: 'banner' };
            case 'stats': return { title: 'Our Impact', subtitle: 'By The Numbers', bg: 'brand', stats: [{ label: 'Souls Reached', value: '1,000+', icon: '🙏' }] };
            case 'testimonies': return { title: 'Testimonies', subtitle: 'Changed Lives', style: 'grid', bg: 'light', testimonies: [{ quote: 'My life was transformed...', name: 'Name', location: 'Location' }] };
            case 'scripture': return { verse: 'Go and make disciples of all nations...', reference: 'Matthew 28:19', context: 'Our Commission', bg: 'brand', align: 'center' };
            case 'service-times': return {
                title: 'When We Gather', subtitle: 'Join us this week.', bg: 'brand',
                location: '', map_link: '',
                services: [
                    { day: 'Sunday', time: '9:00 AM', title: 'Sunday Service', description: 'Main worship gathering.' },
                    { day: 'Wednesday', time: '6:00 PM', title: 'Bible Study', description: 'Go deeper in the Word.' },
                ],
            };
            case 'video': return { title: 'Watch', subtitle: '', url: '', aspect: '16:9', bg: 'gray' };
            case 'gallery': return { title: 'Our Family in Pictures', subtitle: 'Real moments from our church family.', layout: 'masonry', bg: 'white', images: [] };
            case 'newsletter': return { title: 'Stay Connected', subtitle: 'Get weekly devotionals straight to your inbox.', button_text: 'Subscribe', bg: 'brand' };
            case 'scripture-marquee': return { bg: 'brand', speed: 8, verses: [
                { text: 'For with You is the fountain of life; in Your light we see light.', reference: 'Psalm 36:9' },
                { text: 'You are the light of the world.', reference: 'Matthew 5:14' },
            ]};
            case 'founder-card': return {
                eyebrow: 'The Heart Behind the House',
                name: 'Our Founder',
                quote: '',
                bio: '',
                image: '/Founder.png',
                badge: 'FOUNDER & PRESIDENT',
                button_text: '',
                button_link: '',
                reverse: false,
                bg: 'white',
            };
            case 'statement': return structuredClone(WELCOME_STATEMENT);
            case 'sunday-windows': return structuredClone(SUNDAY_WINDOWS);
            case 'sermon-notes': return structuredClone(SERMON_NOTES);
            case 'timeline': return {
                eyebrow: 'A Journey of Faith', title: 'Our Story', subtitle: 'Every chapter has been written by grace.', bg: 'brand',
                milestones: [
                    { year: 'The Beginning', title: 'A vision was birthed', description: 'Born of a single, burning conviction: that the light of God is meant to be carried into the darkest places.', image: '' },
                    { year: 'Today', title: 'A worldwide family', description: 'Anchored to the uncompromised Word, raising disciples and extending the hand of compassion.', image: '' },
                ],
            };
            default: return structuredClone(ABOUT[type as AboutType] ?? {});
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Page Content</h2>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button className="bg-[#140152]">
                            <Plus className="w-4 h-4 mr-2" /> Add Section
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {BLOCK_TYPES.map(bt => (
                            <DropdownMenuItem key={bt.type} onClick={() => addBlock(bt.type)}>
                                {bt.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <div className="space-y-4">
                {blocks.length === 0 && (
                    <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl text-gray-400">
                        <p>No content sections yet. Click "Add Section" to start building.</p>
                    </div>
                )}

                {blocks.map((block, index) => (
                    <BlockEditor
                        key={block.id}
                        block={block}
                        index={index}
                        isFirst={index === 0}
                        isLast={index === blocks.length - 1}
                        onUpdate={(data) => updateBlock(block.id, data)}
                        onRemove={() => removeBlock(block.id)}
                        onMove={(dir) => moveBlock(index, dir)}
                    />
                ))}
            </div>

            <div className="flex justify-center pt-4">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="border-dashed">
                            <Plus className="w-4 h-4 mr-2" /> Add Section at Bottom
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        {BLOCK_TYPES.map(bt => (
                            <DropdownMenuItem key={bt.type} onClick={() => addBlock(bt.type)}>
                                {bt.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    );
}
