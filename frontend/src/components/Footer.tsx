import React from 'react';
import { YatraLogo } from './YatraLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[var(--yt-bg-secondary)] border-t border-[var(--yt-border)] py-12 px-4 lg:px-8 mt-20 relative z-10 text-left transition-colors duration-250">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="flex flex-col items-start gap-3">
          <YatraLogo variant="full" className="!items-start !text-left" />
          <p className="text-xs text-[var(--yt-text-secondary)] leading-relaxed font-semibold mt-1">
            Thoughtfully Planned Journeys. Meaningful Discoveries.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-[var(--yt-gold)] mb-3">
            Platform Capabilities
          </h4>
          <ul className="text-xs text-[var(--yt-text-secondary)] flex flex-col gap-2 font-semibold">
            <li>State-Verified India Discovery</li>
            <li>Interactive Atlas &amp; Route Maps</li>
            <li>Nearby Economic Stay Finder</li>
            <li>Intelligent AI Itinerary Builder</li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-[var(--yt-gold)] mb-3">
            Popular Circuits
          </h4>
          <ul className="text-xs text-[var(--yt-text-secondary)] flex flex-col gap-2 font-semibold">
            <li>Golden Triangle Heritage Loop</li>
            <li>Kerala Backwaters &amp; Misty Hills</li>
            <li>Chhattisgarh &amp; Central Falls</li>
            <li>North-East Valleys &amp; Monasteries</li>
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-[var(--yt-gold)]">
            Coverage
          </h4>
          <p className="text-xs font-bold text-[var(--yt-accent)]">
            All 28 States &amp; 8 Union Territories
          </p>
          <p className="text-[11px] text-[var(--yt-text-secondary)] font-medium">
            Crafted for seamless, accurate discovery across Incredible India.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto border-t border-[var(--yt-border)] mt-8 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[var(--yt-text-secondary)] font-bold gap-2">
        <span>© 2026 Yatra AI. All rights reserved.</span>
        <span className="text-[var(--yt-gold)]">
          Journeys Beyond Maps. Stories Across Every State.
        </span>
      </div>
    </footer>
  );
};
