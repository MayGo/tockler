import { Box, chakra, Flex, VisuallyHidden } from '@chakra-ui/react';
import { keyframes } from '@emotion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    LuArrowLeft,
    LuChevronLeft,
    LuChevronRight,
    LuDownload,
    LuEye,
    LuEyeOff,
    LuPause,
    LuPlay,
} from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';
import { Logger } from '../../logger';
import { toaster } from '../ui/toaster';
import { INK, THEMES } from './palette';
import { clamp } from './shapes';
import { saveSlideImage } from './slideImage';
import type { Slide } from './slides';
import { WrappedStage } from './WrappedStage';

const SLIDE_SECONDS = 10;
/** The height the row of controls takes, with air over it. */
const CONTROLS_HEIGHT = 72;

const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } });
const appear = keyframes({ '0%, 20%': { opacity: 0 }, '100%': { opacity: 1 } });

const focusRing = { outline: '3px solid var(--ink)', outlineOffset: '2px' };
const tint = (amount: number) => `color-mix(in srgb, var(--ink) ${amount}%, transparent)`;

const RoundButton = chakra('button', {
    base: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minW: '40px',
        h: '40px',
        borderRadius: 'full',
        cursor: 'pointer',
        bg: tint(11),
        _hover: { bg: tint(20) },
        _disabled: { opacity: 0.35, cursor: 'default' },
        '&[aria-pressed=true]': { bg: 'var(--ink)', color: 'var(--paper)' },
        _focusVisible: focusRing,
        '& svg': { width: '18px', height: '18px' },
    },
});

const SlideButton = chakra('button', {
    base: {
        flex: 1,
        py: '2',
        cursor: 'pointer',
        _focusVisible: { ...focusRing, borderRadius: 'sm' },
    },
});

/** The page fills the window, so this is the way out of it. */
const FALLBACK_PAGE = '/app/summary';

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface WrappedPlayerProps {
    slides: Slide[];
    year: number;
    /** Takes a slide out, for those that can be. */
    onHide: (slideId: string) => void;
    hiddenCount: number;
    onShowHidden: () => void;
}

export const WrappedPlayer = ({ slides, year, onHide, hiddenCount, onShowHidden }: WrappedPlayerProps) => {
    // Slides join while others are shown, so the place is kept by id, and by number for when that slide is gone.
    const [place, setPlace] = useState({ id: slides[0].id, index: 0 });
    const navigate = useNavigate();
    // The page that led here, as both the menu and Summary do. The first page of a window has none before it.
    const hasPageBefore = useLocation().key !== 'default';
    const goBack = useCallback(
        () => void (hasPageBefore ? navigate(-1) : navigate(FALLBACK_PAGE)),
        [hasPageBefore, navigate],
    );
    const [isStill] = useState(prefersStill);
    const [isPlaying, setIsPlaying] = useState(!isStill);
    const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    const stageRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const drawnRef = useRef<{ stage: WrappedStage; width: number; height: number } | null>(null);

    const found = slides.findIndex((item) => item.id === place.id);
    const index = found === -1 ? Math.min(place.index, slides.length - 1) : found;
    const slide = slides[index];
    const isLast = index === slides.length - 1;

    const goTo = useCallback(
        (next: number) => {
            const to = clamp(0, next, slides.length - 1);
            setPlace({ id: slides[to].id, index: to });
            setTip(null);
        },
        [slides],
    );

    const togglePlaying = useCallback(() => {
        if (!isPlaying && isLast) {
            goTo(0);
        }
        setIsPlaying(!isPlaying);
    }, [goTo, isLast, isPlaying]);

    const onSlideEnd = () => {
        if (isLast) {
            setIsPlaying(false);
        } else {
            goTo(index + 1);
        }
    };

    useEffect(() => {
        const element = stageRef.current;
        if (!element) {
            return undefined;
        }
        const observer = new ResizeObserver(() =>
            setSize({ width: element.clientWidth, height: element.clientHeight }),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useLayoutEffect(() => {
        const [canvas, text] = [canvasRef.current, textRef.current];
        if (!canvas || !text || !size.width) {
            return;
        }
        const drawn = (drawnRef.current ??= { stage: new WrappedStage(canvas, isStill), width: 0, height: 0 });
        const isResized = drawn.width !== size.width || drawn.height !== size.height;
        const isNew = drawn.width === 0;
        if (isResized) {
            drawn.stage.resize(size.width, size.height);
            drawn.width = size.width;
            drawn.height = size.height;
        }
        const top = text.offsetTop + text.offsetHeight + Math.max(16, size.height * 0.035);
        const margin = text.offsetLeft;
        const box = {
            x: margin,
            y: top,
            w: size.width - 2 * margin,
            h: Math.max(80, size.height - CONTROLS_HEIGHT - top),
        };
        drawn.stage.show(slide, box, { instant: isResized && !isNew });
    }, [slide, size, isStill]);

    useEffect(
        () => () => {
            drawnRef.current?.stage.destroy();
            drawnRef.current = null;
        },
        [],
    );

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) {
                return;
            }
            if (event.key === 'ArrowRight') {
                goTo(index + 1);
            } else if (event.key === 'ArrowLeft') {
                goTo(index - 1);
            } else if (event.key === 'Escape') {
                goBack();
            } else if (event.key === ' ' && !(event.target instanceof Element && event.target.closest('button, a'))) {
                event.preventDefault();
                togglePlaying();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [goBack, goTo, index, togglePlaying]);

    const save = async () => {
        try {
            await saveSlideImage(slide, year, index + 1);
        } catch (error) {
            Logger.error('Could not save the slide', error);
            toaster.create({ type: 'error', title: 'The image was not saved', description: String(error) });
        }
    };

    const onPointerMove = (event: React.PointerEvent) => {
        const { offsetX: x, offsetY: y } = event.nativeEvent;
        const text = drawnRef.current?.stage.tipAt(x, y) ?? null;
        setTip(text === null ? null : { text, x, y });
    };

    return (
        <Box
            ref={stageRef}
            role="region"
            aria-label={`Your ${year}, wrapped`}
            position="relative"
            overflow="hidden"
            flex="1"
            minH="540px"
            style={{ '--paper': THEMES[slide.theme].paper, '--ink': INK } as React.CSSProperties}
            bg="var(--paper)"
            color="var(--ink)"
        >
            <chakra.canvas
                ref={canvasRef}
                aria-hidden
                position="absolute"
                inset={0}
                w="100%"
                h="100%"
                onPointerMove={onPointerMove}
                onPointerLeave={() => setTip(null)}
            />

            <Flex position="absolute" insetX={{ base: 4, lg: 6 }} top={2} gap={{ base: '3px', lg: '5px' }}>
                {slides.map((item, i) => (
                    <SlideButton
                        key={item.id}
                        type="button"
                        aria-label={`Slide ${i + 1} of ${slides.length}: ${item.title}`}
                        aria-current={i === index ? 'step' : undefined}
                        onClick={() => goTo(i)}
                    >
                        <Box h="4px" borderRadius="full" bg={tint(22)} overflow="hidden">
                            <Box
                                key={i === index ? 'running' : 'waiting'}
                                h="100%"
                                bg="var(--ink)"
                                transformOrigin="left"
                                transform={i < index || (i === index && isStill) ? undefined : 'scaleX(0)'}
                                animation={
                                    i === index && !isStill
                                        ? `${fill} ${SLIDE_SECONDS}s linear ${isPlaying ? 'running' : 'paused'} both`
                                        : undefined
                                }
                                onAnimationEnd={onSlideEnd}
                            />
                        </Box>
                    </SlideButton>
                ))}
            </Flex>

            <Box
                ref={textRef}
                key={slide.id}
                aria-live={isPlaying ? 'off' : 'polite'}
                position="absolute"
                left="clamp(18px, 4.2vw, 64px)"
                right="clamp(18px, 4.2vw, 64px)"
                top="clamp(40px, 7vh, 72px)"
                pointerEvents="none"
                animation={isStill ? undefined : `${appear} 900ms ease-out`}
            >
                <chakra.h2
                    m={0}
                    maxW="22em"
                    fontSize="clamp(26px, min(4.2vw, 7vh), 60px)"
                    lineHeight="1.08"
                    fontWeight="bold"
                    letterSpacing="-0.03em"
                    textWrap="balance"
                >
                    {slide.title}
                </chakra.h2>
                <chakra.p
                    mt="0.8em"
                    maxW="62ch"
                    fontSize="clamp(14px, 1.35vw, 19px)"
                    lineHeight="1.5"
                    fontWeight="medium"
                    textWrap="pretty"
                >
                    {slide.text}
                </chakra.p>
                <VisuallyHidden>{slide.description}</VisuallyHidden>
            </Box>

            {tip && (
                <Box
                    position="absolute"
                    zIndex={2}
                    pointerEvents="none"
                    left={0}
                    top={0}
                    style={{
                        transform: `translate(${tip.x}px, ${Math.max(6, tip.y - 40)}px) translateX(${tip.x > size.width / 2 ? 'calc(-100% - 10px)' : '14px'})`,
                    }}
                    maxW="calc(50vw)"
                    px="2.5"
                    py="1"
                    borderRadius="lg"
                    bg="var(--ink)"
                    color="var(--paper)"
                    fontWeight="semibold"
                >
                    {tip.text}
                </Box>
            )}

            <Flex
                position="absolute"
                insetX={{ base: 4, lg: 6 }}
                bottom={4}
                justifyContent="space-between"
                alignItems="center"
                gap={3}
                pointerEvents="none"
                css={{ '& > *': { pointerEvents: 'auto' } }}
            >
                <Flex gap={1.5}>
                    <RoundButton
                        type="button"
                        px={{ base: '0', md: '4' }}
                        gap="2"
                        fontWeight="semibold"
                        aria-label="Back"
                        title="Back (Esc)"
                        onClick={goBack}
                    >
                        <LuArrowLeft aria-hidden />
                        <Box as="span" display={{ base: 'none', md: 'inline' }}>
                            Back
                        </Box>
                    </RoundButton>
                    {slide.canHide && (
                        <RoundButton
                            type="button"
                            px={{ base: '0', lg: '4' }}
                            gap="2"
                            fontWeight="semibold"
                            aria-label="Hide this slide"
                            title="Hide this slide"
                            onClick={() => onHide(slide.id)}
                        >
                            <LuEyeOff aria-hidden />
                            <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                                Hide this slide
                            </Box>
                        </RoundButton>
                    )}
                    {isLast && hiddenCount > 0 && (
                        <RoundButton
                            type="button"
                            px={{ base: '0', lg: '4' }}
                            gap="2"
                            fontWeight="semibold"
                            aria-label="Show hidden slides"
                            title="Show hidden slides"
                            onClick={onShowHidden}
                        >
                            <LuEye aria-hidden />
                            <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                                Show hidden slides
                            </Box>
                        </RoundButton>
                    )}
                </Flex>
                <Flex gap={1.5}>
                    <RoundButton
                        type="button"
                        px={{ base: '0', md: '4' }}
                        gap="2"
                        fontWeight="semibold"
                        aria-label="Save image"
                        onClick={() => void save()}
                    >
                        <LuDownload aria-hidden />
                        <Box as="span" display={{ base: 'none', md: 'inline' }}>
                            Save image
                        </Box>
                    </RoundButton>
                    <RoundButton
                        type="button"
                        aria-label="Previous slide"
                        disabled={index === 0}
                        onClick={() => goTo(index - 1)}
                    >
                        <LuChevronLeft aria-hidden />
                    </RoundButton>
                    {!isStill && (
                        <RoundButton
                            type="button"
                            display={{ base: 'none', md: 'inline-flex' }}
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            onClick={togglePlaying}
                        >
                            {isPlaying ? <LuPause aria-hidden /> : <LuPlay aria-hidden />}
                        </RoundButton>
                    )}
                    <RoundButton
                        type="button"
                        aria-label="Next slide"
                        disabled={isLast}
                        onClick={() => goTo(index + 1)}
                    >
                        <LuChevronRight aria-hidden />
                    </RoundButton>
                </Flex>
            </Flex>
        </Box>
    );
};
