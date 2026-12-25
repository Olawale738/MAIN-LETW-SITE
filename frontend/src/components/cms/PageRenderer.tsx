import React from 'react';
import { Block } from '@/lib/api';

// Block Components
import HeroBlock from './blocks/HeroBlock';
import HeroSliderBlock from './blocks/HeroSliderBlock';
import ContentBlock from './blocks/ContentBlock';
import FeaturesBlock from './blocks/FeaturesBlock';
import CTABlock from './blocks/CTABlock';
import ImageBlock from './blocks/ImageBlock';
import SermonListBlock from './blocks/SermonListBlock';
import UpcomingEventsBlock from './blocks/UpcomingEventsBlock';
import ButtonGroupBlock from './blocks/ButtonGroupBlock';
import StatsBlock from './blocks/StatsBlock';
import TestimoniesBlock from './blocks/TestimoniesBlock';
import ScriptureBlock from './blocks/ScriptureBlock';
import ServiceTimesBlock from './blocks/ServiceTimesBlock';
import VideoBlock from './blocks/VideoBlock';
import GalleryBlock from './blocks/GalleryBlock';
import NewsletterBlock from './blocks/NewsletterBlock';
import ScriptureMarqueeBlock from './blocks/ScriptureMarqueeBlock';
import TimelineBlock from './blocks/TimelineBlock';
import FounderCardBlock from './blocks/FounderCardBlock';
import StatementBlock from './blocks/StatementBlock';
import SundayWindowsBlock from './blocks/SundayWindowsBlock';
import SermonNotesBlock from './blocks/SermonNotesBlock';
import AboutTown from '@/components/about/AboutTown';
import { AboutBeliefs, AboutCome, AboutFounder, AboutTogether, AboutValues, AboutWhy } from '@/components/about/AboutSections';
import { upgradeBlocks } from '@/lib/cmsUpgrade';

/**
 * Saved text sometimes carries HTML entities ("Ministries &amp; Pathways").
 * Blocks print most fields as plain text, so visitors saw the code itself.
 * &lt; and &gt; are left alone on purpose: some titles are rendered as HTML,
 * and decoding those could turn harmless text into live markup.
 */
function decodeEntities<T>(value: T): T {
    if (typeof value === 'string') {
        if (value.includes('<')) return value; // real HTML: the browser decodes it
        return value
            .replace(/&nbsp;/g, ' ')
            .replace(/&(#39|apos|rsquo);/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&') as T & string;
    }
    if (Array.isArray(value)) return value.map(decodeEntities) as T & unknown[];
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decodeEntities(v)])) as T;
    }
    return value;
}

interface PageRendererProps {
    blocks: Block[];
}

const BLOCK_COMPONENTS: Record<string, React.FC<any>> = {
    hero: HeroBlock,
    'hero-slider': HeroSliderBlock,
    content: ContentBlock,
    features: FeaturesBlock,
    cta: CTABlock,
    image: ImageBlock,
    'sermon-list': SermonListBlock,
    'upcoming-events': UpcomingEventsBlock,
    'button-group': ButtonGroupBlock,
    stats: StatsBlock,
    testimonies: TestimoniesBlock,
    scripture: ScriptureBlock,
    'service-times': ServiceTimesBlock,
    video: VideoBlock,
    gallery: GalleryBlock,
    newsletter: NewsletterBlock,
    'scripture-marquee': ScriptureMarqueeBlock,
    timeline: TimelineBlock,
    'founder-card': FounderCardBlock,
    statement: StatementBlock,
    'sunday-windows': SundayWindowsBlock,
    'sermon-notes': SermonNotesBlock,
    'about-town': AboutTown,
    'about-founder': AboutFounder,
    'about-why': AboutWhy,
    'about-window': AboutValues,
    'about-beliefs': AboutBeliefs,
    'about-together': AboutTogether,
    'about-come': AboutCome,
};

export default function PageRenderer({ blocks }: PageRendererProps) {
    if (!blocks || blocks.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-col w-full">
            {upgradeBlocks(blocks).map((block) => {
                const Component = BLOCK_COMPONENTS[block.type];

                if (!Component) {
                    console.warn(`No component found for block type: ${block.type}`);
                    return null;
                }

                // Suppress the deprecated 'How Can We Help You Today?' block
                // regardless of how it was saved.
                const d = (block.data || {}) as { title?: string; subtitle?: string; buttons?: { text?: string }[]; slides?: { title?: string; eyebrow?: string }[] };
                const title = String(d.title || '').toLowerCase();
                const subtitle = String(d.subtitle || '').toLowerCase();
                if (title.includes('how can we help') || subtitle.includes('take your next step with us')) return null;
                if (Array.isArray(d.buttons)) {
                    const labels = d.buttons.map(b => String(b?.text || '').toLowerCase().trim());
                    const signature = ['become a member', 'prayer request', 'watch sermons', 'give'];
                    const matches = signature.filter(s => labels.includes(s)).length;
                    if (matches >= 3) return null;
                }
                // Suppress the legacy 'Encounter the Light of God' hero-slider
                // saved before PremiumHero replaced it. Strip HTML tags first
                // because admin titles often contain <span style="color:..."> wrappers.
                const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').toLowerCase().trim();
                if (block.type === 'hero-slider' && Array.isArray(d.slides)) {
                    const heroText = d.slides.map(s => stripHtml(s?.title || '') + ' ' + stripHtml(s?.eyebrow || '')).join(' ');
                    if (heroText.includes('encounter the light') || heroText.includes('welcome to letw') ||
                        heroText.includes('plan to become') || heroText.includes('worldwide family')) return null;
                }
                // Also suppress any standalone 'hero' block carrying the same legacy copy.
                if (block.type === 'hero' || block.type === 'hero-slider') {
                    const allText = stripHtml(String(d.title || '')) + ' ' + stripHtml(String(d.subtitle || ''));
                    if (allText.includes('encounter the light') || allText.includes('plan to become our member')) return null;
                }

                return <Component key={block.id} data={decodeEntities(block.data)} />;
            })}
        </div>
    );
}
