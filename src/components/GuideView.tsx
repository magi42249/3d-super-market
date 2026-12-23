import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Terminal } from 'lucide-react';
import { DEPARTMENTS } from '../data/catalog';
import { CameraPresetId } from '../types/store';

interface GuideViewProps {
  onJumpToAisle: (preset: CameraPresetId) => void;
}

const VSCODE_STEPS: Array<{
  step: string;
  title: string;
  description: string;
  command?: string;
}> = [
  {
    step: '01',
    title: 'Install Node.js & VS Code',
    description:
      'Make sure Node.js (v20 LTS or newer) and Visual Studio Code are installed on your desktop. Open the terminal in VS Code (Ctrl + ` or Terminal -> New Terminal) and verify your version:',
    command: 'node -v && npm -v',
  },
  {
    step: '02',
    title: 'Open the Project Folder',
    description:
      'Download or clone your SmartMart 3D project folder, open it inside VS Code (File -> Open Folder), and move into the project directory in the terminal if needed:',
    command: 'cd smartmart-3d',
  },
  {
    step: '03',
    title: 'Install Dependencies',
    description:
      'Install React, Vite, Tailwind CSS, Lucide icons, and Three.js (plus TypeScript definitions) in a single command:',
    command: 'npm install',
  },
  {
    step: '04',
    title: 'Run the Local Development Server',
    description:
      'Launch the live desktop supermarket preview. Open the printed localhost URL (default port 3000) in Chrome or Edge for smooth hardware-accelerated WebGL:',
    command: 'npm run dev',
  },
  {
    step: '05',
    title: 'Build for Production Deployment',
    description:
      'When you finish customizing products, store signage, or delivery slots, compile the production bundle and check for any TypeScript issues:',
    command: 'npm run build',
  },
];

export const GuideView: React.FC<GuideViewProps> = ({ onJumpToAisle }) => {
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(id);
      window.setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-10">
      {/* Page Title */}
      <div className="border-b border-black/8 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#141918]">
          Store Directory & VS Code Setup Guide
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A6360]">
          Jump straight into any 3D supermarket department, learn the desktop camera shortcuts, or
          follow the terminal commands to run and customize SmartMart 3D on your computer.
        </p>
      </div>

      {/* Section 1: Interactive Store Aisle Directory */}
      <section className="mt-8">
        <h2 className="text-xl font-bold text-[#141918]">01. Supermarket Floor Directory</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {DEPARTMENTS.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => onJumpToAisle(dept.id)}
              className="group flex flex-col justify-between rounded-xl border border-black/10 bg-white p-5 text-left transition-all hover:border-[#155E4B] hover:shadow-sm cursor-pointer"
            >
              <div>
                <p className="font-mono text-xs font-medium text-[#5A6360]">
                  Aisle {dept.aisleNumber}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#141918] group-hover:text-[#155E4B]">
                  {dept.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6360]">{dept.description}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#155E4B]">
                <span>Go to Aisle</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => onJumpToAisle('checkout')}
            className="group flex flex-col justify-between rounded-xl border border-black/10 bg-[#141918] p-5 text-left text-white transition-all hover:bg-[#1E2624] cursor-pointer"
          >
            <div>
              <p className="font-mono text-xs font-medium text-white/65">Front Zone</p>
              <h3 className="mt-1 text-base font-bold">Checkout Lanes & Carts</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/75">
                Inspect dual conveyor lanes, barcode scanners, overhead signs, and chrome shopping
                carts near the entrance.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <span>View Checkout</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>
      </section>

      {/* Section 2: Navigation Controls */}
      <section className="mt-12 border-t border-black/8 pt-8">
        <h2 className="text-xl font-bold text-[#141918]">02. Desktop Controls & Shortcuts</h2>
        <div className="mt-4 overflow-hidden rounded-xl border border-black/10 bg-white">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-black/6">
              <tr>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#141918] w-56">
                  Left Drag / Scroll
                </td>
                <td className="px-5 py-3.5 text-[#3F4845]">
                  Rotate camera around the store and zoom smoothly in Orbit Mode.
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#141918]">
                  Click Any Product
                </td>
                <td className="px-5 py-3.5 text-[#3F4845]">
                  Opens full product details, pack size variants, nutrition overview, and Add to
                  Cart.
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#141918]">
                  W A S D / Arrow Keys
                </td>
                <td className="px-5 py-3.5 text-[#3F4845]">
                  Walk through aisles at eye level when switched to Walk Mode (hold Shift to move
                  faster).
                </td>
              </tr>
              <tr>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#141918]">
                  H Key
                </td>
                <td className="px-5 py-3.5 text-[#3F4845]">
                  Collapse or expand the bottom 3D control dock for an unobstructed view.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: VS Code Terminal Step-by-Step Guide */}
      <section className="mt-12 border-t border-black/8 pt-8">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-5 w-5 text-[#155E4B]" />
          <h2 className="text-xl font-bold text-[#141918]">
            03. Run Locally Using VS Code Terminal
          </h2>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-[#5A6360]">
          Follow these 5 steps in Visual Studio Code to run, edit, and build your own SmartMart 3D
          supermarket website on your computer.
        </p>

        <div className="mt-5 space-y-3.5">
          {VSCODE_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-black/10 bg-white p-5"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-bold text-[#155E4B]">{item.step}</span>
                <h3 className="text-base font-bold text-[#141918]">{item.title}</h3>
              </div>
              <p className="mt-1.5 text-sm text-[#3F4845]">{item.description}</p>
              {item.command && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#141918] px-4 py-2.5 text-white">
                  <code className="font-mono text-xs text-[#D7F5EA] overflow-x-auto">
                    {item.command}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.step, item.command!)}
                    className="inline-flex items-center gap-1.5 rounded bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedIdx === item.step ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Customization Quick Map */}
        <div className="mt-6 rounded-xl border border-black/10 bg-[#F0F2EF] p-5">
          <h3 className="text-sm font-bold text-[#141918]">Where to customize in VS Code</h3>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#3F4845]">
            <li>
              <code className="font-mono font-semibold text-[#141918]">src/data/catalog.ts</code> —
              Edit product names, real prices (INR/USD), pack sizes, stock counts, and departments.
            </li>
            <li>
              <code className="font-mono font-semibold text-[#141918]">src/three/textures.ts</code>{' '}
              — Customize floor terrazzo style, oak wood tones, aisle signage text, and packaging
              labels.
            </li>
            <li>
              <code className="font-mono font-semibold text-[#141918]">
                src/three/buildSupermarket.ts
              </code>{' '}
              — Add new shelving aisles, checkout lanes, lighting colors, or 3D props.
            </li>
            <li>
              <code className="font-mono font-semibold text-[#141918]">
                src/components/CartDrawer.tsx
              </code>{' '}
              — Modify delivery slots, tax percentage, free delivery threshold, or payment methods.
            </li>
          </ul>
        </div>
      </section>
    </main>
  );
};
