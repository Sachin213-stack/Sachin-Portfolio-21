import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import PhilosophyLoopRail from '@/components/PhilosophyLoopRail';
import PixelImageReveal from '@/components/PixelImageReveal';
import ScrollReactiveThread from '@/components/ScrollReactiveThread';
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

function initSkillTooltip(): () => void {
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
  const coarseOrNoHover = window.matchMedia('(hover: none), (pointer: coarse)');

  let showTimer = 0;
  let hideTimer = 0;
  let activeEl: HTMLElement | null = null;
  let insideTip = false;
  let openedByTap = false;
  let lastPointerDownAt = 0;
  let lastPointerType = '';
  let handledPointerUpAt = 0;
  let pendingTap: {
    pointerId: number;
    x: number;
    y: number;
    target: HTMLElement | null;
    moved: boolean;
  } | null = null;

  const isTouchLike = (pointerType: string) =>
    pointerType === 'touch' || (pointerType !== 'mouse' && coarseOrNoHover.matches);

  const findTipTarget = (node: EventTarget | null): HTMLElement | null => {
    if (!(node instanceof Element)) return null;
    const direct = node.closest<HTMLElement>('[data-tip-full]');
    if (direct) return direct;
    const pill = node.closest<HTMLElement>('.is-skill-logo');
    return pill?.querySelector<HTMLElement>('[data-tip-full]') ?? null;
  };

  // --- position helper (fixed coords, viewport-clamped) ---
  const position = (el: HTMLElement) => {
    const anchor = el.closest<HTMLElement>('.is-skill-logo') ?? el;
    const rect = anchor.getBoundingClientRect();
    const vw = Math.max(1, document.documentElement.clientWidth || window.innerWidth);
    const vh = Math.max(1, document.documentElement.clientHeight || window.innerHeight);
    const edgePad = vw <= 360 ? 8 : 10;
    const gap = 10;
    const maxW = Math.max(160, vw - edgePad * 2);
    const targetW = Math.min(240, maxW);

    // Apply width before measuring offsetHeight so line wrapping matches final box
    tip.style.width = `${targetW}px`;
    tip.style.maxWidth = `${maxW}px`;

    const tipW = tip.offsetWidth || targetW;
    const tipH = tip.offsetHeight;

    let left = rect.left + rect.width / 2 - tipW / 2;
    left = Math.max(edgePad, Math.min(left, vw - tipW - edgePad));

    const spaceAbove = rect.top - edgePad - gap;
    const spaceBelow = vh - rect.bottom - edgePad - gap;
    let top = spaceAbove >= tipH || spaceAbove >= spaceBelow
      ? rect.top - tipH - gap
      : rect.bottom + gap;
    top = Math.max(edgePad, Math.min(top, Math.max(edgePad, vh - tipH - edgePad)));

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top  = `${Math.round(top)}px`;
  };

  const showNow = (el: HTMLElement, fromTap = false) => {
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
    openedByTap = fromTap;
  };

  const hideTip = (delay = HIDE_DELAY) => {
    clearTimeout(showTimer);
    showTimer = 0;
    clearTimeout(hideTimer);
    const commitHide = () => {
      tip.classList.remove('is-visible');
      tip.style.display = 'none';
      tip.setAttribute('aria-hidden', 'true');
      activeEl = null;
      insideTip = false;
      openedByTap = false;
      hideTimer = 0;
    };
    if (delay <= 0) {
      commitHide();
      return;
    }
    hideTimer = window.setTimeout(commitHide, delay);
  };

  const onPointerOver = (e: PointerEvent) => {
    if (isTouchLike(e.pointerType) || coarseOrNoHover.matches) return;

    if (e.target instanceof Node && tip.contains(e.target)) {
      insideTip = true;
      clearTimeout(hideTimer);
      hideTimer = 0;
      return;
    }
    insideTip = false;

    const target = findTipTarget(e.target);
    if (!target) return;

    if (target === activeEl && tip.classList.contains('is-visible')) return;

    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = 0;

    showTimer = window.setTimeout(() => {
      showNow(target, false);
    }, SHOW_DELAY);
  };

  const onPointerOut = (e: PointerEvent) => {
    if (isTouchLike(e.pointerType) || coarseOrNoHover.matches) return;

    const leaving = findTipTarget(e.target);
    const entering = findTipTarget(e.relatedTarget);

    if (entering) {
      clearTimeout(showTimer);
      showTimer = 0;
      return;
    }

    if (leaving) {
      clearTimeout(showTimer);
      showTimer = 0;
      if (!insideTip && !openedByTap) hideTip();
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    lastPointerDownAt = performance.now();
    lastPointerType = e.pointerType;
    const target = findTipTarget(e.target);
    const touchOrCoarse = e.pointerType === 'touch' || coarseOrNoHover.matches;

    if ((touchOrCoarse || openedByTap) && activeEl && !target) {
      hideTip(0);
    }

    if ((touchOrCoarse || e.pointerType === 'pen') && e.isPrimary) {
      pendingTap = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        target,
        moved: false
      };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pendingTap || e.pointerId !== pendingTap.pointerId || pendingTap.moved) return;
    if (Math.hypot(e.clientX - pendingTap.x, e.clientY - pendingTap.y) > 10) {
      pendingTap.moved = true;
    }
  };

  const onPointerCancel = (e: PointerEvent) => {
    if (pendingTap && e.pointerId === pendingTap.pointerId) {
      pendingTap = null;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!pendingTap || e.pointerId !== pendingTap.pointerId) return;
    const tap = pendingTap;
    pendingTap = null;
    if (tap.moved) return;

    handledPointerUpAt = performance.now();
    const target = tap.target ?? findTipTarget(e.target);
    if (!target) {
      if (activeEl) hideTip(0);
      return;
    }

    clearTimeout(showTimer);
    showTimer = 0;
    if (activeEl === target && tip.classList.contains('is-visible')) {
      hideTip(0);
    } else {
      showNow(target, true);
    }
  };

  const onClick = (e: MouseEvent) => {
    // Skip synthetic click following our own pointerup tap handler
    if (performance.now() - handledPointerUpAt < 350) return;
    const touchOrCoarse = lastPointerType === 'touch' || coarseOrNoHover.matches;
    const target = findTipTarget(e.target);

    if (!touchOrCoarse) {
      if (openedByTap && activeEl && !target) hideTip(0);
      return;
    }

    if (!target) {
      if (activeEl) hideTip(0);
      return;
    }

    clearTimeout(showTimer);
    showTimer = 0;
    if (activeEl === target && tip.classList.contains('is-visible')) {
      hideTip(0);
    } else {
      showNow(target, true);
    }
  };

  const onTipEnter = () => {
    insideTip = true;
    clearTimeout(hideTimer);
    hideTimer = 0;
  };

  const onTipLeave = () => {
    insideTip = false;
    if (!openedByTap) hideTip();
  };

  const onFocusIn = (e: FocusEvent) => {
    const target = findTipTarget(e.target);
    if (!target) return;
    // Ignore focus caused directly by pointer tap/click so tap-to-toggle doesn't clash
    if (performance.now() - lastPointerDownAt < 600) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    showNow(target, false);
  };

  const onFocusOut = (e: FocusEvent) => {
    if (openedByTap) return;
    const target = findTipTarget(e.target);
    if (target) hideTip(0);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    lastPointerDownAt = 0;
    if (e.key === 'Escape' && activeEl) {
      hideTip(0);
    }
  };

  const syncVisiblePosition = () => {
    if (!activeEl || !tip.classList.contains('is-visible')) return;
    if (!activeEl.isConnected) {
      hideTip(0);
      return;
    }
    const anchor = activeEl.closest<HTMLElement>('.is-skill-logo') ?? activeEl;
    const rect = anchor.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom < -12 || rect.top > vh + 12) {
      hideTip(0);
      return;
    }
    position(activeEl);
  };

  document.addEventListener('pointerover', onPointerOver, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointercancel', onPointerCancel, { passive: true });
  document.addEventListener('pointerup', onPointerUp, { passive: true });
  document.addEventListener('click', onClick);
  tip.addEventListener('pointerenter', onTipEnter);
  tip.addEventListener('pointerleave', onTipLeave);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', syncVisiblePosition, { passive: true });
  window.addEventListener('resize', syncVisiblePosition, { passive: true });
  window.addEventListener('orientationchange', syncVisiblePosition, { passive: true });
  window.visualViewport?.addEventListener('resize', syncVisiblePosition, { passive: true });

  return () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointercancel', onPointerCancel);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('click', onClick);
    tip.removeEventListener('pointerenter', onTipEnter);
    tip.removeEventListener('pointerleave', onTipLeave);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('scroll', syncVisiblePosition);
    window.removeEventListener('resize', syncVisiblePosition);
    window.removeEventListener('orientationchange', syncVisiblePosition);
    window.visualViewport?.removeEventListener('resize', syncVisiblePosition);
    tip.remove();
  };
}

// ─────────────────────────────────────────────────────────────────────────────

function SmoothScroll() {
  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touchDevice = window.matchMedia('(hover: none) and (pointer: coarse)');
    const compactViewport = window.matchMedia('(max-width: 900px), (max-height: 640px)');
    const tightViewport = window.matchMedia('(max-width: 600px), (max-height: 480px)');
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
    let depthRafId = 0;
    let disposed = false;

    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    const getProgress = (rect: DOMRect | null, viewportHeight: number) => {
      if (!rect) return 0;
      return clamp((viewportHeight - rect.top) / (viewportHeight + rect.height), 0, 1);
    };

    const updateScrollDepth = () => {
      // Skip 3D perspective/translateZ churn on touch devices so Android/iOS scroll stays on the hardware compositor
      if (touchDevice.matches) {
        clearScrollDepth();
        return;
      }
      const viewportHeight = Math.max(1, window.innerHeight || document.documentElement.clientHeight);
      const motionScale = tightViewport.matches ? 0.35 : compactViewport.matches ? 0.55 : 1;
      const heroRect = hero?.getBoundingClientRect() ?? null;
      const stackRect = stack?.getBoundingClientRect() ?? null;
      const aboutRect = about?.getBoundingClientRect() ?? null;
      const contactRect = contact?.getBoundingClientRect() ?? null;

      if (heroRect && heroRect.bottom > -40 && heroRect.top < viewportHeight + 40) {
        const heroExit = clamp(-heroRect.top / Math.max(heroRect.height * 0.8, viewportHeight), 0, 1);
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
      }

      if (stackRect && stackRect.bottom > -80 && stackRect.top < viewportHeight + 80) {
        const stackProgress = getProgress(stackRect, viewportHeight);
        const stackPhase = (stackProgress - 0.5) * 2;
        const stackFocus = Math.sin(stackProgress * Math.PI);
        stackCards.forEach((card, index) => {
          const offset = index - (stackCards.length - 1) / 2;
          const side = index % 2 === 0 ? 1 : -1;
          card.style.setProperty('--stack-y', `${stackPhase * side * 8 * motionScale}px`);
          card.style.setProperty('--stack-z', `${(stackFocus * 24 - Math.abs(offset) * 6) * motionScale}px`);
          card.style.setProperty('--stack-rotate', `${stackPhase * side * 2.2 * motionScale}deg`);
        });
      }

      if (aboutRect && aboutRect.bottom > -80 && aboutRect.top < viewportHeight + 80) {
        const aboutProgress = getProgress(aboutRect, viewportHeight);
        const aboutPhase = (aboutProgress - 0.5) * 2;
        aboutPanels.forEach((panel, index) => {
          const side = index === 0 ? -1 : 1;
          panel.style.setProperty('--about-y', `${aboutPhase * side * 10 * motionScale}px`);
          panel.style.setProperty('--about-z', `${(10 - Math.abs(aboutPhase) * 10) * side * motionScale}px`);
          panel.style.setProperty('--about-rotate', `${aboutPhase * side * 1.4 * motionScale}deg`);
        });
      }

      if (contactRect && contactRect.bottom > -80 && contactRect.top < viewportHeight + 80) {
        const contactProgress = getProgress(contactRect, viewportHeight);
        const contactPhase = (contactProgress - 0.5) * 2;
        const contactFocus = 1 - Math.abs(contactPhase);
        contactItems.forEach((item, index) => {
          item.style.setProperty('--contact-y', `${contactPhase * (index - 1.5) * 3 * motionScale}px`);
          item.style.setProperty('--contact-z', `${(contactFocus * 20 - index * 3) * motionScale}px`);
          item.style.setProperty('--contact-rotate', `${-contactPhase * (index % 2 ? 1 : -1) * motionScale}deg`);
        });
      }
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
      if (disposed) return;
      if (motionPreference.matches) {
        clearScrollDepth();
        return;
      }
      updateScrollDepth();
    };

    const scheduleDepthUpdate = (syncLenis = false) => {
      if (disposed || depthRafId) return;
      depthRafId = requestAnimationFrame(() => {
        depthRafId = 0;
        if (disposed) return;
        if (syncLenis) lenis?.resize();
        updateScrollDepthWhenEnabled();
      });
    };

    const onViewportResize = () => scheduleDepthUpdate(false);
    const onOrientationChange = () => scheduleDepthUpdate(true);

    const syncMotionPreference = () => {
      removeScrollListener?.();
      removeScrollListener = undefined;
      lenis?.destroy();
      lenis = undefined;

      if (motionPreference.matches) {
        clearScrollDepth();
        return;
      }

      const isTouch = touchDevice.matches;
      lenis = new Lenis({
        autoRaf: true,
        autoResize: true,
        anchors: {
          duration: isTouch ? 0.65 : 0.9,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
        },
        lerp: 0.085,
        smoothWheel: !isTouch,
        wheelMultiplier: 0.92,
        touchMultiplier: 1,
        syncTouch: false, // Preserve silky native hardware-composited touch momentum on Android/iOS
        allowNestedScroll: true,
        stopInertiaOnNavigate: true
      });

      if (isTouch) {
        clearScrollDepth();
      } else {
        removeScrollListener = lenis.on('scroll', () => scheduleDepthUpdate(false));
        updateScrollDepth();
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(onViewportResize)
        : null;
    resizeObserver?.observe(document.documentElement);

    window.addEventListener('resize', onViewportResize, { passive: true });
    window.addEventListener('orientationchange', onOrientationChange, { passive: true });
    window.visualViewport?.addEventListener('resize', onViewportResize, { passive: true });
    compactViewport.addEventListener('change', onViewportResize);
    tightViewport.addEventListener('change', onViewportResize);
    touchDevice.addEventListener('change', syncMotionPreference);
    syncMotionPreference();
    motionPreference.addEventListener('change', syncMotionPreference);
    document.fonts?.ready.then(() => {
      if (!disposed) scheduleDepthUpdate(true);
    });

    return () => {
      disposed = true;
      if (depthRafId) cancelAnimationFrame(depthRafId);
      resizeObserver?.disconnect();
      motionPreference.removeEventListener('change', syncMotionPreference);
      touchDevice.removeEventListener('change', syncMotionPreference);
      compactViewport.removeEventListener('change', onViewportResize);
      tightViewport.removeEventListener('change', onViewportResize);
      window.removeEventListener('resize', onViewportResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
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
    if (active) return;
    const section = document.getElementById('stack');
    if (!section) return;

    if (!('IntersectionObserver' in window)) {
      setActive(true);
      return;
    }

    let observer: IntersectionObserver | null = null;
    let currentMargin = '';

    const getRootMargin = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      if (vh <= 540) return '0px 0px 0px 0px';
      if (vh <= 720) return '0px 0px -15% 0px';
      return '0px 0px -28% 0px';
    };

    const observe = () => {
      const nextMargin = getRootMargin();
      if (observer && nextMargin === currentMargin) return;
      observer?.disconnect();
      currentMargin = nextMargin;
      observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            setActive(true);
            observer?.disconnect();
            observer = null;
          }
        },
        { rootMargin: currentMargin, threshold: 0 }
      );
      observer.observe(section);
    };

    observe();
    window.addEventListener('resize', observe, { passive: true });
    window.addEventListener('orientationchange', observe, { passive: true });
    window.visualViewport?.addEventListener('resize', observe, { passive: true });

    return () => {
      window.removeEventListener('resize', observe);
      window.removeEventListener('orientationchange', observe);
      window.visualViewport?.removeEventListener('resize', observe);
      observer?.disconnect();
    };
  }, [active]);

  if (!active) return null;

  return (
    <LaserFlow
      surfaceLevel={1}
      beamPosition={0.5}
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

function useNearViewport(sectionId: string, rootMargin = '450px 0px'): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (active) return;
    const section = document.getElementById(sectionId);
    if (!section) return;
    if (!('IntersectionObserver' in window)) {
      setActive(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setActive(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [active, sectionId, rootMargin]);

  return active;
}

function StackGrainientBackground() {
  const active = useNearViewport('stack', '450px 0px');
  const target = document.getElementById('stack-grainient-root');
  if (!active || !target) return null;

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
  const active = useNearViewport('contact', '450px 0px');
  const target = document.getElementById('contact-effect-root');
  if (!active || !target) return null;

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
  const active = useNearViewport('about', '450px 0px');
  const target = document.getElementById('about-microslats-root');
  if (!active || !target) return null;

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

function PortfolioProximityText({
  item,
  compact
}: {
  item: ProximityTextTarget;
  compact: boolean;
}) {
  const containerRef = useRef<HTMLElement | null>(item.element);

  return createPortal(
    <VariableProximity
      label={item.label}
      containerRef={containerRef}
      fromFontVariationSettings="'wght' 700, 'opsz' 14"
      toFontVariationSettings="'wght' 1000, 'opsz' 40"
      radius={compact ? 96 : 140}
      falloff="linear"
      smoothing={0.2}
      scale={compact ? 1.02 : 1.04}
      lift={compact ? 0.02 : 0.035}
    />,
    item.element,
    item.id
  );
}

function PortfolioProximityTextEffects() {
  const [targets, setTargets] = useState<ProximityTextTarget[]>([]);
  const [enabled, setEnabled] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const activeEntriesRef = useRef<ProximityTextTarget[]>([]);
  const nextIdRef = useRef(0);

  const restoreEntries = (onlyIfEmpty: boolean) => {
    if (!activeEntriesRef.current.length) return;
    const remaining: ProximityTextTarget[] = [];
    const items = activeEntriesRef.current.splice(0);
    items.forEach(item => {
      const { element, originalText } = item;
      if (onlyIfEmpty && element.childNodes.length > 0) {
        remaining.push(item);
        return;
      }
      delete element.dataset.portfolioProximity;
      if (element.isConnected) {
        element.replaceChildren(document.createTextNode(originalText));
      }
    });
    if (remaining.length) {
      activeEntriesRef.current.push(...remaining);
    }
  };

  useEffect(() => {
    const fineHoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactQuery = window.matchMedia('(max-width: 768px)');

    const syncFlags = () => {
      setEnabled(fineHoverQuery.matches && !reducedMotionQuery.matches);
      setCompact(compactQuery.matches);
    };

    syncFlags();
    fineHoverQuery.addEventListener('change', syncFlags);
    reducedMotionQuery.addEventListener('change', syncFlags);
    compactQuery.addEventListener('change', syncFlags);

    return () => {
      fineHoverQuery.removeEventListener('change', syncFlags);
      reducedMotionQuery.removeEventListener('change', syncFlags);
      compactQuery.removeEventListener('change', syncFlags);
    };
  }, []);

  // Restore original text synchronously after React unmounts portals (before paint)
  useLayoutEffect(() => {
    if (enabled) return;
    restoreEntries(false);
  }, [enabled]);

  // Restore on full component unmount (after commitMutationEffects removes portals)
  useEffect(() => {
    return () => {
      restoreEntries(true);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      setTargets(current => (current.length ? [] : current));
      return;
    }

    const selector = 'h1, h2, h3, h4, h5, h6, strong, b, .hero h1 .hero-lead, .hero h1 .hero-accent';
    const headingSelector = 'h1, h2, h3, h4, h5, h6';

    const pruneDisconnected = () => {
      const entries = activeEntriesRef.current;
      const connected = entries.filter(item => item.element.isConnected);
      if (connected.length !== entries.length) {
        entries.splice(0, entries.length, ...connected);
        setTargets([...connected]);
      }
    };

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
        const item = { id: nextIdRef.current++, element, label, originalText };
        activeEntriesRef.current.push(item);
        added.push(item);
      });

      if (added.length) setTargets([...activeEntriesRef.current]);
    };

    enhance(document);
    const observer = new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node instanceof Element) {
            if (!node.closest('[data-portfolio-proximity="true"]')) {
              enhance(node);
            }
          } else if (
            node.parentElement &&
            !node.parentElement.closest('[data-portfolio-proximity="true"]')
          ) {
            enhance(node.parentElement);
          }
        });
      });
      pruneDisconnected();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('resize', pruneDisconnected, { passive: true });
    window.addEventListener('orientationchange', pruneDisconnected, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', pruneDisconnected);
      window.removeEventListener('orientationchange', pruneDisconnected);
    };
  }, [enabled]);

  return enabled
    ? targets.map(item => <PortfolioProximityText key={item.id} item={item} compact={compact} />)
    : null;
}

function HeroParticleBursts() {
  const target = document.getElementById('home');
  if (!target) return null;
  return createPortal(<HeroParticleBurst />, target);
}

function PortfolioScrollThread() {
  return createPortal(<ScrollReactiveThread />, document.body);
}

function PortfolioPhilosophyRail() {
  const target = document.getElementById('philosophy-rail-root');
  if (!target) return null;
  return createPortal(<PhilosophyLoopRail />, target);
}

const mount = document.getElementById('laser-flow-root');
if (mount) {
  const root = createRoot(mount);
  root.render(
    <>
      <SmoothScroll />
      <PortfolioScrollThread />
      <PortfolioPhilosophyRail />
      <HeroParticleBursts />
      <PixelImageReveal
        targetSelector=".hero-portrait-media"
        effect="assemble"
        duration={2.4}
        pixelSize={5}
        spacing={1}
        roundness={0}
        colorFrom="image"
        brightness={130}
        glow={60}
        glowSize={14}
        scatter={45}
        travel={24}
        smoothness={50}
        easing="easeInOut"
        fit="contain"
        positionX={50}
        positionY={100}
      />
      <StackLaserBackground />
      <StackGrainientBackground />
      <StackSkillFallingText />
      <ContactDistortionBackground />
      <AboutMicroSlatsBackground />
      <PortfolioProximityTextEffects />
    </>
  );
  // Global DOM tooltip for skill monograms (works after FallingText physics moves DOM nodes)
  const disposeTooltip = initSkillTooltip();
  import.meta.hot?.dispose(() => {
    disposeTooltip();
    root.unmount();
  });
}
