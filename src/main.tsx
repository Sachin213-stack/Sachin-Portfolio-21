import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import Lenis from 'lenis';
import {
  siCrewai,
  siHuggingface,
  siLangchain,
  siLanggraph,
  siModelcontextprotocol,
  siNumpy,
  siOllama,
  siPandas,
  siPython,
  siPytorch,
  siScikitlearn,
  siTensorflow
} from 'simple-icons';
import 'lenis/dist/lenis.css';
import FallingText from '@/components/FallingText';
import Grainient from '@/components/Grainient';
import LaserFlow from '@/components/LaserFlow';
import GridDistortion from '@/components/GridDistortion';
import HeroParticleBurst from '@/components/HeroParticleBurst';
import MicroSlats from '@/components/MicroSlats';
import VariableProximity from '@/components/VariableProximity';
import './index.css';

const STACK_SKILLS = [
  'Python', 'SQL', 'NumPy', 'Pandas', 'Data Visualization', 'Statistics',
  'Machine Learning', 'Deep Learning', 'Supervised Learning', 'Unsupervised Learning',
  'Anomaly Detection', 'Feature Engineering', 'Model Evaluation', 'PyTorch',
  'TensorFlow', 'Scikit-learn', 'NLP', 'Tokenization', 'Word Embeddings',
  'Transformer Architecture', 'Encoder-Decoder Models', 'Hugging Face Transformers',
  'Generative AI', 'LLMs', 'Prompt Engineering', 'Context Engineering',
  'LLM Fine-Tuning', 'RAG', 'Vector Databases', 'Semantic Search', 'LLM Evaluation',
  'LLM Inference', 'Structured Outputs', 'LangChain', 'LangGraph', 'LlamaIndex',
  'Ollama', 'Hugging Face', 'Agentic AI', 'AI Agent Development',
  'Multi-Agent Systems', 'Agent Orchestration', 'Agent Routing', 'Tool Calling',
  'Function Calling', 'Agent Memory', 'Agent Planning', 'Agent State Management',
  'Human-in-the-Loop AI', 'AutoGen', 'CrewAI', 'MCP', 'Speech Recognition', 'STT',
  'TTS', 'STS', 'Voice Agents', 'Conversational AI', 'Explainable AI',
  'AI Guardrails', 'Responsible AI', 'Prompt Injection Defense', 'AI Observability'
];
const STACK_SKILLS_TEXT = STACK_SKILLS.join(' · ');

// Shortform + tooltip data for conceptual skills without official logos
const SKILL_META: Record<string, { short: string; full: string; desc: string }> = {
  'SQL':                      { short: 'SQL',    full: 'SQL',                              desc: 'Structured Query Language for querying and managing relational databases.' },
  'Data Visualization':       { short: 'DV',     full: 'Data Visualization',               desc: 'Representing data graphically to uncover patterns, trends, and insights.' },
  'Statistics':               { short: 'STAT',   full: 'Statistics',                       desc: 'Mathematical methods for collecting, analysing, and interpreting data.' },
  'Machine Learning':         { short: 'ML',     full: 'Machine Learning',                 desc: 'Algorithms that learn from data to make predictions or decisions.' },
  'Deep Learning':            { short: 'DL',     full: 'Deep Learning',                    desc: 'Neural-network-based learning with many layers for complex pattern recognition.' },
  'Supervised Learning':      { short: 'SL',     full: 'Supervised Learning',              desc: 'Training models on labelled data to predict outcomes on new inputs.' },
  'Unsupervised Learning':    { short: 'UL',     full: 'Unsupervised Learning',            desc: 'Finding hidden structure in unlabelled data through clustering and embedding.' },
  'Anomaly Detection':        { short: 'AD',     full: 'Anomaly Detection',                desc: 'Identifying rare items or events that deviate significantly from the norm.' },
  'Feature Engineering':      { short: 'FE',     full: 'Feature Engineering',              desc: 'Transforming raw data into informative representations that improve model performance.' },
  'Model Evaluation':         { short: 'ME',     full: 'Model Evaluation',                 desc: 'Measuring model quality using metrics like accuracy, F1, AUC, and cross-validation.' },
  'NLP':                      { short: 'NLP',    full: 'Natural Language Processing',      desc: 'Techniques enabling machines to understand, generate, and reason over text.' },
  'Tokenization':             { short: 'TOK',    full: 'Tokenization',                     desc: 'Splitting text into sub-word or character units as model input.' },
  'Word Embeddings':          { short: 'WE',     full: 'Word Embeddings',                  desc: 'Dense vector representations that capture semantic relationships between words.' },
  'Transformer Architecture': { short: 'TA',     full: 'Transformer Architecture',         desc: 'Self-attention-based neural network architecture powering modern LLMs.' },
  'Encoder-Decoder Models':   { short: 'ED',     full: 'Encoder-Decoder Models',           desc: 'Sequence-to-sequence architecture used for translation, summarisation, and more.' },
  'Generative AI':            { short: 'GAI',    full: 'Generative AI',                    desc: 'AI systems that generate text, images, code, or audio from learned distributions.' },
  'LLMs':                     { short: 'LLM',    full: 'Large Language Models',            desc: 'Billion-parameter models trained on vast text corpora to understand and generate language.' },
  'Prompt Engineering':       { short: 'PE',     full: 'Prompt Engineering',               desc: 'Crafting inputs to reliably steer LLM behaviour toward desired outputs.' },
  'Context Engineering':      { short: 'CE',     full: 'Context Engineering',              desc: 'Structuring the full context window—system prompt, memory, tools—to guide model reasoning.' },
  'LLM Fine-Tuning':          { short: 'FT',     full: 'LLM Fine-Tuning',                  desc: 'Adapting a pre-trained LLM to a specific task or domain using targeted training data.' },
  'RAG':                      { short: 'RAG',    full: 'Retrieval-Augmented Generation',   desc: 'Grounding LLM responses with dynamically retrieved external knowledge.' },
  'Vector Databases':         { short: 'VDB',    full: 'Vector Databases',                 desc: 'Databases optimised for similarity search over high-dimensional embeddings.' },
  'Semantic Search':          { short: 'SS',     full: 'Semantic Search',                  desc: 'Retrieval based on meaning and intent rather than keyword matching.' },
  'LLM Evaluation':           { short: 'EVAL',   full: 'LLM Evaluation',                   desc: 'Systematic assessment of LLM outputs for quality, safety, and alignment.' },
  'LLM Inference':            { short: 'INF',    full: 'LLM Inference',                    desc: 'Running trained models efficiently to generate outputs at production scale.' },
  'Structured Outputs':       { short: 'SO',     full: 'Structured Outputs',               desc: 'Constraining LLM responses to valid JSON, schemas, or typed objects.' },
  'LlamaIndex':               { short: 'LI',     full: 'LlamaIndex',                       desc: 'Data framework for connecting LLMs to external data sources and indices.' },
  'Agentic AI':               { short: 'AGT',    full: 'Agentic AI',                       desc: 'AI systems that autonomously plan, act, and iterate to complete multi-step goals.' },
  'AI Agent Development':     { short: 'AID',    full: 'AI Agent Development',             desc: 'Building autonomous agents that perceive, reason, use tools, and take actions.' },
  'Multi-Agent Systems':      { short: 'MAS',    full: 'Multi-Agent Systems',              desc: 'Coordinating multiple specialised AI agents to solve complex, decomposable tasks.' },
  'Agent Orchestration':      { short: 'AO',     full: 'Agent Orchestration',              desc: 'Managing the lifecycle, communication, and task routing of multiple agents.' },
  'Agent Routing':            { short: 'AR',     full: 'Agent Routing',                    desc: 'Directing tasks to the most suitable agent based on intent or capability.' },
  'Tool Calling':             { short: 'TC',     full: 'Tool Calling',                     desc: 'Enabling LLMs to invoke external functions, APIs, or services mid-generation.' },
  'Function Calling':         { short: 'FC',     full: 'Function Calling',                 desc: 'Structured LLM output format for reliably invoking typed functions with arguments.' },
  'Agent Memory':             { short: 'AM',     full: 'Agent Memory',                     desc: 'Persisting short- and long-term context so agents recall and build on past interactions.' },
  'Agent Planning':           { short: 'AP',     full: 'Agent Planning',                   desc: 'Decomposing high-level goals into executable sub-tasks through chain-of-thought or search.' },
  'Agent State Management':   { short: 'ASM',    full: 'Agent State Management',           desc: 'Tracking and updating the internal state of an agent across multi-step workflows.' },
  'Human-in-the-Loop AI':     { short: 'HITL',   full: 'Human-in-the-Loop AI',             desc: 'Integrating human review and feedback into AI pipelines at critical decision points.' },
  'AutoGen':                  { short: 'AG',     full: 'AutoGen',                          desc: 'Microsoft framework for building multi-agent conversational AI systems.' },
  'Speech Recognition':       { short: 'SR',     full: 'Speech Recognition',               desc: 'Converting spoken audio into text using acoustic and language models.' },
  'STT':                      { short: 'STT',    full: 'Speech-to-Text',                   desc: 'Transcribing human speech into written text in real time.' },
  'TTS':                      { short: 'TTS',    full: 'Text-to-Speech',                   desc: 'Synthesising natural-sounding speech audio from written text.' },
  'STS':                      { short: 'STS',    full: 'Speech-to-Speech',                 desc: 'Direct voice-to-voice translation or transformation without intermediate text.' },
  'Voice Agents':             { short: 'VA',     full: 'Voice Agents',                     desc: 'Conversational AI systems that interact through spoken language in real time.' },
  'Conversational AI':        { short: 'CAI',    full: 'Conversational AI',                desc: 'Systems designed to hold natural, context-aware dialogues with users.' },
  'Explainable AI':           { short: 'XAI',    full: 'Explainable AI',                   desc: 'Methods that make AI decisions transparent and interpretable to humans.' },
  'AI Guardrails':            { short: 'GRL',    full: 'AI Guardrails',                    desc: 'Safety layers that detect, filter, and block harmful or off-policy model outputs.' },
  'Responsible AI':           { short: 'RAI',    full: 'Responsible AI',                   desc: 'Principles and practices for building fair, safe, and accountable AI systems.' },
  'Prompt Injection Defense': { short: 'PID',    full: 'Prompt Injection Defense',         desc: 'Techniques to detect and prevent adversarial inputs that hijack LLM behaviour.' },
  'AI Observability':         { short: 'AIO',    full: 'AI Observability',                 desc: 'Monitoring, tracing, and debugging AI systems in production for reliability.' },
};
const STACK_SKILL_LOGOS = new Map([
  ['Python', siPython],
  ['NumPy', siNumpy],
  ['Pandas', siPandas],
  ['PyTorch', siPytorch],
  ['TensorFlow', siTensorflow],
  ['Scikit-learn', siScikitlearn],
  ['Hugging Face', siHuggingface],
  ['Hugging Face Transformers', siHuggingface],
  ['LangChain', siLangchain],
  ['LangGraph', siLanggraph],
  ['Ollama', siOllama],
  ['CrewAI', siCrewai],
  ['MCP', siModelcontextprotocol]
]);

// ── Skill Tooltip — pure DOM, global singleton ───────────────────────────────
// Root cause of previous failure: #about-skill-fall-root had pointer-events:none
// which silently swallowed ALL mouse events. Fixed in CSS.
// Uses event delegation on document so it survives FallingText's DOM moves.
// Tooltip is position:fixed so overflow:hidden on parent containers cannot clip it.

function initSkillTooltip() {
  const tip = document.createElement('div');
  tip.className = 'skill-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('aria-hidden', 'true');
  tip.innerHTML =
    '<div class="skill-tooltip-header"><span class="skill-tooltip-title"></span></div>' +
    '<div class="skill-tooltip-body"><span class="skill-tooltip-desc"></span></div>';
  document.body.appendChild(tip);

  const titleEl = tip.querySelector('.skill-tooltip-title') as HTMLElement;
  const descEl  = tip.querySelector('.skill-tooltip-desc')  as HTMLElement;

  const SHOW_DELAY = 500; // ms before tooltip appears
  const HIDE_DELAY = 120; // ms grace period on leave

  let showTimer = 0;
  let hideTimer = 0;
  let activeEl:  HTMLElement | null = null;
  let insideTip  = false;

  // --- position helper (fixed coords, viewport-clamped) ---
  const position = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const TW   = 240;
    const GAP  = 10;

    let left = rect.left + rect.width / 2 - TW / 2;
    let top  = rect.top - tip.offsetHeight - GAP;

    // clamp horizontal
    left = Math.max(8, Math.min(left, window.innerWidth - TW - 8));
    // flip below if too close to top
    if (top < 8) top = rect.bottom + GAP;

    tip.style.left  = `${left}px`;
    tip.style.top   = `${top}px`;
    tip.style.width = `${TW}px`;
  };

  const showNow = (el: HTMLElement) => {
    clearTimeout(hideTimer);
    hideTimer = 0;

    titleEl.textContent = el.dataset.tipFull ?? '';
    descEl.textContent  = el.dataset.tipDesc ?? '';

    // measure before showing so offsetHeight is correct
    tip.classList.remove('is-visible');
    tip.style.display = 'flex';
    position(el);
    tip.classList.add('is-visible');
    tip.setAttribute('aria-hidden', 'false');
    activeEl = el;
  };

  const hideTip = (delay = HIDE_DELAY) => {
    clearTimeout(showTimer);
    showTimer = 0;
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      tip.classList.remove('is-visible');
      tip.style.display = 'none';
      tip.setAttribute('aria-hidden', 'true');
      activeEl = null;
      insideTip = false;
    }, delay);
  };

  // --- event delegation on document ---
  // pointerenter fires once when pointer enters an element (no bubbling needed here)
  // We use 'pointerover' which does bubble, so delegation works.

  document.addEventListener('pointerover', (e) => {
    // Check if we're over the tooltip itself
    if (tip.contains(e.target as Node)) {
      insideTip = true;
      clearTimeout(hideTimer);
      hideTimer = 0;
      return;
    }
    insideTip = false;

    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-tip-full]');
    if (!target) return;

    // Same element already showing — do nothing
    if (target === activeEl && tip.classList.contains('is-visible')) return;

    // New element — cancel any pending show/hide and start fresh timer
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = 0;

    showTimer = window.setTimeout(() => {
      showNow(target);
    }, SHOW_DELAY);
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    const leaving = (e.target as HTMLElement).closest<HTMLElement>('[data-tip-full]');
    const entering = (e.relatedTarget as HTMLElement | null)?.closest<HTMLElement>('[data-tip-full]');

    // Moving from one skill directly to another — showTimer will restart via pointerover
    if (entering) {
      clearTimeout(showTimer);
      showTimer = 0;
      return;
    }

    // Leaving a skill entirely
    if (leaving) {
      clearTimeout(showTimer);
      showTimer = 0;
      if (!insideTip) hideTip();
    }
  }, { passive: true });

  // Tooltip itself — keep visible while pointer is on it
  tip.addEventListener('pointerenter', () => {
    insideTip = true;
    clearTimeout(hideTimer);
    hideTimer = 0;
  });
  tip.addEventListener('pointerleave', () => {
    insideTip = false;
    hideTip();
  });

  // Keyboard support
  document.addEventListener('focusin', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-tip-full]');
    if (target) {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      showNow(target);
    }
  });
  document.addEventListener('focusout', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-tip-full]');
    if (target) hideTip(0);
  });
}

// ─────────────────────────────────────────────────────────────────────────────

function SmoothScroll() {
  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactViewport = window.matchMedia('(max-width: 820px)');
    const hero = document.querySelector<HTMLElement>('#home');
    const heroCopy = hero?.querySelector<HTMLElement>('.hero-copy');
    const heroArt = hero?.querySelector<HTMLElement>('.art');
    const stack = document.querySelector<HTMLElement>('#stack');
    const stackCards = Array.from(stack?.querySelectorAll<HTMLElement>('.stack-col') ?? []);
    const about = document.querySelector<HTMLElement>('#about');
    const aboutPanels = Array.from(about?.querySelectorAll<HTMLElement>('.about-grid > *') ?? []);
    const contact = document.querySelector<HTMLElement>('#contact');
    const contactItems = Array.from(contact?.querySelectorAll<HTMLElement>('.contact > *') ?? []);
    let lenis: Lenis | undefined;
    let removeScrollListener: (() => void) | undefined;

    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    const getProgress = (rect: DOMRect | null, viewportHeight: number) => {
      if (!rect) return 0;
      return clamp((viewportHeight - rect.top) / (viewportHeight + rect.height), 0, 1);
    };

    const updateScrollDepth = () => {
      const viewportHeight = window.innerHeight;
      const motionScale = compactViewport.matches ? 0.55 : 1;
      const heroRect = hero?.getBoundingClientRect() ?? null;
      const stackRect = stack?.getBoundingClientRect() ?? null;
      const aboutRect = about?.getBoundingClientRect() ?? null;
      const contactRect = contact?.getBoundingClientRect() ?? null;
      const heroExit = heroRect
        ? clamp(-heroRect.top / Math.max(heroRect.height * 0.8, viewportHeight), 0, 1)
        : 0;
      const stackProgress = getProgress(stackRect, viewportHeight);
      const aboutProgress = getProgress(aboutRect, viewportHeight);
      const contactProgress = getProgress(contactRect, viewportHeight);

      if (heroCopy) {
        heroCopy.style.setProperty('--hero-copy-y', `${-heroExit * 18 * motionScale}px`);
        heroCopy.style.setProperty('--hero-copy-z', `${-heroExit * 32 * motionScale}px`);
        heroCopy.style.setProperty('--hero-copy-scale', `${1 - heroExit * 0.02 * motionScale}`);
      }
      if (heroArt) {
        heroArt.style.setProperty('--hero-art-y', `${-heroExit * 24 * motionScale}px`);
        heroArt.style.setProperty('--hero-art-z', `${-heroExit * 72 * motionScale}px`);
        heroArt.style.setProperty('--hero-art-scale', `${1 - heroExit * 0.035 * motionScale}`);
      }

      const stackPhase = (stackProgress - 0.5) * 2;
      const stackFocus = Math.sin(stackProgress * Math.PI);
      stackCards.forEach((card, index) => {
        const offset = index - (stackCards.length - 1) / 2;
        const side = index % 2 === 0 ? 1 : -1;
        card.style.setProperty('--stack-y', `${stackPhase * side * 8 * motionScale}px`);
        card.style.setProperty('--stack-z', `${(stackFocus * 24 - Math.abs(offset) * 6) * motionScale}px`);
        card.style.setProperty('--stack-rotate', `${stackPhase * side * 2.2 * motionScale}deg`);
      });

      const aboutPhase = (aboutProgress - 0.5) * 2;
      aboutPanels.forEach((panel, index) => {
        const side = index === 0 ? -1 : 1;
        panel.style.setProperty('--about-y', `${aboutPhase * side * 10 * motionScale}px`);
        panel.style.setProperty('--about-z', `${(10 - Math.abs(aboutPhase) * 10) * side * motionScale}px`);
        panel.style.setProperty('--about-rotate', `${aboutPhase * side * 1.4 * motionScale}deg`);
      });

      const contactPhase = (contactProgress - 0.5) * 2;
      const contactFocus = 1 - Math.abs(contactPhase);
      contactItems.forEach((item, index) => {
        item.style.setProperty('--contact-y', `${contactPhase * (index - 1.5) * 3 * motionScale}px`);
        item.style.setProperty('--contact-z', `${(contactFocus * 20 - index * 3) * motionScale}px`);
        item.style.setProperty('--contact-rotate', `${-contactPhase * (index % 2 ? 1 : -1) * motionScale}deg`);
      });
    };

    const clearScrollDepth = () => {
      const targets = [heroCopy, heroArt, ...stackCards, ...aboutPanels, ...contactItems];
      const properties = [
        '--hero-copy-y', '--hero-copy-z', '--hero-copy-scale',
        '--hero-art-y', '--hero-art-z', '--hero-art-scale',
        '--stack-y', '--stack-z', '--stack-rotate',
        '--about-y', '--about-z', '--about-rotate',
        '--contact-y', '--contact-z', '--contact-rotate'
      ];
      targets.forEach(target => {
        properties.forEach(property => target?.style.removeProperty(property));
      });
    };

    const updateScrollDepthWhenEnabled = () => {
      if (motionPreference.matches) {
        clearScrollDepth();
        return;
      }
      updateScrollDepth();
    };

    const syncMotionPreference = () => {
      removeScrollListener?.();
      removeScrollListener = undefined;

      if (motionPreference.matches) {
        lenis?.destroy();
        lenis = undefined;
        clearScrollDepth();
      } else if (!lenis) {
        lenis = new Lenis({ autoRaf: true, anchors: true });
        removeScrollListener = lenis.on('scroll', updateScrollDepthWhenEnabled);
        updateScrollDepth();
      }
    };

    window.addEventListener('resize', updateScrollDepthWhenEnabled, { passive: true });
    compactViewport.addEventListener('change', updateScrollDepthWhenEnabled);
    syncMotionPreference();
    motionPreference.addEventListener('change', syncMotionPreference);

    return () => {
      motionPreference.removeEventListener('change', syncMotionPreference);
      compactViewport.removeEventListener('change', updateScrollDepthWhenEnabled);
      window.removeEventListener('resize', updateScrollDepthWhenEnabled);
      removeScrollListener?.();
      lenis?.destroy();
      clearScrollDepth();
    };
  }, []);

  return null;
}

function StackLaserBackground() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const section = document.getElementById('stack');
    if (!section) return;

    if (!('IntersectionObserver' in window)) {
      setActive(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setActive(true);
        observer.disconnect();
      }
    }, { rootMargin: `0px 0px -${Math.round(window.innerHeight * 0.4)}px 0px` });

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  if (!active) return null;

  return (
    <LaserFlow
      surfaceLevel={1}
      beamPosition={0.65}
      color="#2563EB"
      theme="light"
      intensity={1.8}
      flare={1.5}
      spread={1}
      spill={1.65}
      fog={1.35}
      dust={2}
      beamWidth={0.4}
      streaks={1.5}
      dots={0.5}
      pulse={2}
      speed={3}
      seed={3}
      className="laser-flow-root"
    />
  );
}

function StackSkillFallingText() {
  const target = document.getElementById('about-skill-fall-root');
  if (!target) return null;

  return createPortal(
    <FallingText
      text={STACK_SKILLS_TEXT}
      items={STACK_SKILLS}
      renderItem={skill => {
        const logo = STACK_SKILL_LOGOS.get(skill);

        // Skills with official logos — unchanged
        if (logo) {
          return (
            <svg
              className="stack-skill-logo"
              viewBox="0 0 24 24"
              fill={`#${logo.hex}`}
              aria-hidden="true"
              focusable="false"
            >
              <path d={logo.path} />
            </svg>
          );
        }

        // Conceptual skills — plain span with data-* for global DOM tooltip
        const meta = SKILL_META[skill];
        if (meta) {
          const fs = meta.short.length <= 2 ? '10px'
                   : meta.short.length === 3 ? '9px'
                   : meta.short.length === 4 ? '8px' : '7px';
          return (
            <span
              className="stack-skill-monogram stack-skill-monogram--tip"
              style={{ fontSize: fs }}
              data-tip-full={meta.full}
              data-tip-desc={meta.desc}
              tabIndex={0}
              aria-label={meta.full}
            >
              {meta.short}
            </span>
          );
        }

        // Fallback: auto-generate initials (same as before)
        const words = skill
          .replace(/([a-z])([A-Z])/g, '$1 $2')
          .split(/[^A-Za-z0-9]+/)
          .filter(Boolean);
        const initials = (/^[A-Z]{2,3}s?$/.test(skill)
          ? skill.slice(0, 3)
          : words.map(part => part.length <= 3 ? part : part[0]).join('')
        )
          .slice(0, 3)
          .toUpperCase();
        return <span className="stack-skill-monogram" aria-hidden="true">{initials}</span>;
      }}
      highlightWords={['Generative', 'LLM', 'AI', 'Agent', 'Explainable']}
      trigger="scroll"
      restoreDelay={0}
      fontSize="clamp(.875rem, 1.25vw, 1.05rem)"
      accentColor="#3847ff"
      className="stack-skill-fall"
    />,
    target
  );
}

function StackGrainientBackground() {
  const target = document.getElementById('stack-grainient-root');
  if (!target) return null;

  return createPortal(
    <Grainient
      colors={['#072235', '#0B3048', '#3847FF', '#B9F12F']}
      angle={290}
      flow={0.85}
      silk={0.32}
      grainAmount={0.14}
      bands={3}
      softness={0.94}
      scale={0.75}
      speed={0.55}
      grainSize={1.1}
      contrast={1.15}
      saturation={0.9}
      interactive={false}
      grainAnimated
      clickSwirl={false}
      dpr={1.25}
      className="stack-grainient"
    />,
    target
  );
}

function ContactDistortionBackground() {
  const target = document.getElementById('contact-effect-root');
  if (!target) return null;

  return createPortal(
    <GridDistortion
      imageSrc="/contact-distortion.svg?v=1"
      grid={24}
      radius={0.22}
      strength={0.035}
      relaxation={0.985}
      mode="push"
      softness={0.38}
      chroma={0.12}
      idle={0.12}
      clickRipple
      intro
    />,
    target
  );
}

function AboutMicroSlatsBackground() {
  const target = document.getElementById('about-microslats-root');
  if (!target) return null;

  return createPortal(
    <MicroSlats
      preset="swell"
      color="#0B3048"
      glintColor="#3847FF"
      backgroundColor="transparent"
      slatWidth={2}
      slatHeight={6}
      gap={1}
      roundness={0.75}
      interactive
      cursorStrength={0.8}
      cursorSize={40}
      swirl={0}
      trail={1.4}
      lean={0.4}
      intro
      speed={0.35}
      className="about-microslats"
      style={{ position: 'absolute', inset: 0 }}
    />,
    target
  );
}

type ProximityTextTarget = {
  id: number;
  element: HTMLElement;
  label: string;
  originalText: string;
};

function PortfolioProximityText({ item }: { item: ProximityTextTarget }) {
  const containerRef = useRef<HTMLElement | null>(item.element);

  return createPortal(
    <VariableProximity
      label={item.label}
      containerRef={containerRef}
      fromFontVariationSettings="'wght' 700, 'opsz' 14"
      toFontVariationSettings="'wght' 1000, 'opsz' 40"
      radius={140}
      falloff="linear"
      smoothing={0.2}
      scale={1.04}
      lift={0.035}
    />,
    item.element,
    item.id
  );
}

function PortfolioProximityTextEffects() {
  const [targets, setTargets] = useState<ProximityTextTarget[]>([]);

  useEffect(() => {
    const selector = 'h1, h2, h3, h4, h5, h6, strong, b';
    const headingSelector = 'h1, h2, h3, h4, h5, h6';
    const entries: ProximityTextTarget[] = [];
    let nextId = 0;

    const enhance = (scope: ParentNode) => {
      const candidates = [
        ...(scope instanceof Element && scope.matches(selector) ? [scope as HTMLElement] : []),
        ...Array.from(scope.querySelectorAll<HTMLElement>(selector))
      ];
      const added: ProximityTextTarget[] = [];

      candidates.forEach(element => {
        if (
          element.dataset.portfolioProximity === 'true' ||
          element.matches('.hero h1') ||
          (element.matches('strong, b') && element.closest(headingSelector))
        ) {
          return;
        }

        const originalText = element.textContent ?? '';
        const label = originalText.replace(/\s+/g, ' ').trim();
        if (!label) return;

        element.replaceChildren();
        element.dataset.portfolioProximity = 'true';
        const item = { id: nextId++, element, label, originalText };
        entries.push(item);
        added.push(item);
      });

      if (added.length) setTargets(current => [...current, ...added]);
    };

    enhance(document);
    const observer = new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node instanceof Element) enhance(node);
          else if (node.parentElement) enhance(node.parentElement);
        });
      });

      const connected = entries.filter(item => item.element.isConnected);
      if (connected.length !== entries.length) {
        entries.splice(0, entries.length, ...connected);
        setTargets(connected);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      entries.forEach(({ element, originalText }) => {
        delete element.dataset.portfolioProximity;
        element.replaceChildren(document.createTextNode(originalText));
      });
    };
  }, []);

  return targets.map(item => <PortfolioProximityText key={item.id} item={item} />);
}

function HeroParticleBursts() {
  const target = document.getElementById('home');
  if (!target) return null;
  return createPortal(<HeroParticleBurst />, target);
}

const mount = document.getElementById('laser-flow-root');
if (mount) {
  const root = createRoot(mount);
  root.render(
    <>
      <SmoothScroll />
      <HeroParticleBursts />
      <StackLaserBackground />
      <StackGrainientBackground />
      <StackSkillFallingText />
      <ContactDistortionBackground />
      <AboutMicroSlatsBackground />
      <PortfolioProximityTextEffects />
    </>
  );
  // Global DOM tooltip for skill monograms (works after FallingText physics moves DOM nodes)
  initSkillTooltip();
  import.meta.hot?.dispose(() => root.unmount());
}
