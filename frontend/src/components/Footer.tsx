import React from 'react';
import { Compass } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#111815] border-t border-[#26362E] py-12 px-4 lg:px-8 mt-20 relative z-10 text-left">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#10B981] flex items-center justify-center text-[#080B0A]">
              <Compass className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="text-xl font-black text-[#F5F5F0]">
              Yatra<span className="text-[#10B981]">AI</span>
            </span>
          </div>
          <p className="text-xs text-[#A1A9A3] leading-relaxed font-semibold">
            Thoughtfully Planned Journeys. Meaningful Discoveries.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-[#D4B779] mb-3">
            Platform Capabilities
          </h4>
          <ul className="text-xs text-[#A1A9A3] flex flex-col gap-2 font-semibold">
            <li>State-Verified India Discovery</li>
            <li>Interactive Atlas &amp; Route Maps</li>
            <li>Nearby Economic Stay Finder</li>
            <li>Intelligent AI Itinerary Builder</li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-[#D4B779] mb-3">
            Popular Circuits
          </h4>
          <ul className="text-xs text-[#A1A9A3] flex flex-col gap-2 font-semibold">
            <li>Golden Triangle Heritage Loop</li>
            <li>Kerala Backwaters &amp; Misty Hills</li>
            <li>Chhattisgarh &amp; Central Falls</li>
            <li>North-East Valleys &amp; Monasteries</li>
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-[#D4B779]">
            Coverage
          </h4>
          <p className="text-xs font-bold text-[#34D399]">
            All 28 States &amp; 8 Union Territories
          </p>
          <p className="text-[11px] text-[#A1A9A3] font-medium">
            Crafted for seamless, accurate discovery across Incredible India.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto border-t border-[#26362E] mt-8 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-[#A1A9A3] font-bold gap-2">
        <span>© 2026 Yatra AI. All rights reserved.</span>
        <span className="text-[#D4B779]">Obsidian &amp; Emerald Edition</span>
      </div>
    </footer>
  );
};
