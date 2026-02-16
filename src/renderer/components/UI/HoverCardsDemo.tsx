import React from 'react';
import { 
  HoverCard, 
  StackedHoverCard, 
  FlipHoverCard, 
  MagneticHoverCard,
  HoverCardContent 
} from './HoverCards';

// Sample data for demo
const sampleCards: HoverCardContent[] = [
  {
    title: 'AI Code Assistant',
    description: 'Intelligent code completion and suggestions powered by advanced AI models.',
    icon: <span>🤖</span>,
    tags: ['AI', 'ML', 'Automation'],
    stats: [
      { label: 'Accuracy', value: '98.5%' },
      { label: 'Latency', value: '<50ms' },
    ],
    action: {
      label: 'Enable Assistant',
      onClick: () => console.log('AI Assistant enabled'),
    },
  },
  {
    title: 'Smart Autocomplete',
    description: 'Context-aware suggestions that understand your code structure.',
    icon: <span>✨</span>,
    tags: ['IntelliSense', 'Prediction'],
    stats: [
      { label: 'Languages', value: '50+' },
      { label: 'Savings', value: '40%' },
    ],
  },
  {
    title: 'Real-time Collaboration',
    description: 'Work together with your team in real-time with live cursors and edits.',
    icon: <span>👥</span>,
    tags: ['Team', 'Sync', 'Live'],
    action: {
      label: 'Start Session',
      onClick: () => console.log('Starting collaboration'),
    },
  },
  {
    title: 'Cloud Sync',
    description: 'Your projects, settings, and extensions synced across all devices.',
    icon: <span>☁️</span>,
    tags: ['Cloud', 'Backup', 'Cross-platform'],
    stats: [
      { label: 'Uptime', value: '99.99%' },
      { label: 'Storage', value: 'Unlimited' },
    ],
  },
];

const flipCardBack: HoverCardContent = {
  title: 'Advanced Features',
  description: 'Unlock premium capabilities with the Pro plan.',
  icon: <span>🚀</span>,
  stats: [
    { label: 'API Calls', value: '10K/mo' },
    { label: 'Models', value: 'All' },
  ],
  action: {
    label: 'Upgrade Now',
    onClick: () => console.log('Upgrade clicked'),
  },
};

// Main demo showcase component
export function HoverCardsDemo() {
  return (
    <div className="p-8 min-h-screen bg-[#0d1117]">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-[#e6edf3] mb-2">
          Hover Cards Showcase
        </h1>
        <p className="text-[#8b949e]">
          Beautiful cards that reveal dynamic content on hover with stunning animations
        </p>
      </div>

      {/* Section 1: Default Variants with Different Animations */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#58a6ff] rounded-full"></span>
          Default Cards with Animations
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {sampleCards.slice(0, 4).map((card, index) => (
            <HoverCard
              key={index}
              content={card}
              variant="default"
              animation={['slide', 'fade', 'scale', 'reveal'][index] as 'slide' | 'fade' | 'scale' | 'reveal'}
            />
          ))}
        </div>
      </section>

      {/* Section 2: Glass Variant */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#bc8cff] rounded-full"></span>
          Glass Effect Cards
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sampleCards.slice(0, 3).map((card, index) => (
            <HoverCard
              key={index}
              content={card}
              variant="glass"
              animation="slide"
            />
          ))}
        </div>
      </section>

      {/* Section 3: Gradient Variant */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#7ee787] rounded-full"></span>
          Gradient Cards
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sampleCards.slice(0, 2).map((card, index) => (
            <HoverCard
              key={index}
              content={card}
              variant="gradient"
              animation="fade"
            />
          ))}
        </div>
      </section>

      {/* Section 4: Cyber Variant */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#39d2c0] rounded-full"></span>
          Cyber Cards
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {sampleCards.slice(0, 4).map((card, index) => (
            <HoverCard
              key={index}
              content={card}
              variant="cyber"
              animation="reveal"
            />
          ))}
        </div>
      </section>

      {/* Section 5: Stacked Cards */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#f0883e] rounded-full"></span>
          Stacked Cards (3D Depth Effect)
        </h2>
        
        <div className="flex flex-wrap gap-4 items-start justify-center max-w-2xl mx-auto px-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="w-72">
              <StackedHoverCard
                content={sampleCards[index % sampleCards.length]}
                stackIndex={index}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Section 6: Flip Cards */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#f85149] rounded-full"></span>
          Flip Cards (3D Rotation)
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {sampleCards.slice(0, 4).map((card, index) => (
            <FlipHoverCard
              key={index}
              frontContent={card}
              backContent={flipCardBack}
            />
          ))}
        </div>
      </section>

      {/* Section 7: Magnetic Cards */}
      <section className="mb-12">
        <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 flex items-center gap-2">
          <span className="w-1 h-6 bg-[#d29922] rounded-full"></span>
          Magnetic Cards (Mouse Follow)
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sampleCards.slice(0, 3).map((card, index) => (
            <MagneticHoverCard
              key={index}
              content={card}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export default HoverCardsDemo;
