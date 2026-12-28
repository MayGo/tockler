import { Button, Center, Spinner, Text, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { loadHidden, markOf, saveHidden } from '../components/Wrapped/hiddenSlides';
import { buildPatternSlides } from '../components/Wrapped/patternSlides';
import { buildSlides } from '../components/Wrapped/slides';
import { WrappedPlayer } from '../components/Wrapped/WrappedPlayer';
import { toaster } from '../components/ui/toaster';
import { Logger } from '../logger';
import { Finding, getWrapped, getWrappedPatterns, WrappedStats } from '../services/wrapped.api';

type Loaded = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; stats: WrappedStats };

const BackLink = () => (
    <Button variant="outline" asChild>
        <RouterLink to="/app/summary">Back to Summary</RouterLink>
    </Button>
);

const Message = ({ title, children }: { title: string; children: ReactNode }) => (
    <Center flex="1" p={6}>
        <VStack gap={3} maxW="26rem" textAlign="center">
            <Text textStyle="lg" fontWeight="semibold">
                {title}
            </Text>
            {children}
            <BackLink />
        </VStack>
    </Center>
);

const WrappedYear = ({ year }: { year: number }) => {
    const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
    const [findings, setFindings] = useState<Finding[]>([]);
    const [hidden, setHidden] = useState(loadHidden);

    useEffect(() => {
        let isCurrent = true;
        // The shapes are drawn on a canvas, which does not wait for the font by itself.
        Promise.all([getWrapped(year), document.fonts?.ready])
            .then(([stats]) => isCurrent && setLoaded({ kind: 'ready', stats }))
            .catch((error) => {
                Logger.error('Could not load the year', error);
                if (isCurrent) {
                    setLoaded({ kind: 'failed' });
                }
            });
        return () => {
            isCurrent = false;
        };
    }, [year]);

    // These take a few seconds more, as they are looked for in all years, so the rest is shown before them.
    const isReady = loaded.kind === 'ready';
    useEffect(() => {
        if (!isReady) {
            return undefined;
        }
        let isCurrent = true;
        getWrappedPatterns(year)
            .then((found) => isCurrent && setFindings(found))
            .catch((error) => {
                Logger.error('Could not look for patterns', error);
                if (isCurrent) {
                    toaster.create({
                        type: 'error',
                        title: 'Some slides are missing',
                        description:
                            'Tockler could not look for patterns. The log file, listed under Support, says why.',
                    });
                }
            });
        return () => {
            isCurrent = false;
        };
    }, [year, isReady]);

    const slides = useMemo(() => {
        const shown = findings.filter(({ id }) => !hidden.has(markOf(id)));
        return loaded.kind === 'ready' ? buildSlides(loaded.stats, buildPatternSlides(shown, year)) : [];
    }, [loaded, findings, hidden, year]);

    // From what is stored, as Undo can still be clicked after this page is left.
    const changeHidden = (change: (marks: Set<string>) => void) => {
        const marks = new Set(loadHidden());
        change(marks);
        saveHidden(marks);
        setHidden(marks);
    };
    const show = (ids: string[]) => changeHidden((marks) => ids.forEach((id) => marks.delete(markOf(id))));
    const hide = (id: string) => {
        changeHidden((marks) => marks.add(markOf(id)));
        toaster.create({ title: 'Slide hidden', action: { label: 'Undo', onClick: () => show([id]) } });
    };
    const hiddenIds = findings.map(({ id }) => id).filter((id) => hidden.has(markOf(id)));

    if (loaded.kind === 'loading') {
        return (
            <Center flex="1" role="status">
                <VStack gap={3}>
                    <Spinner />
                    <Text color="fg.muted">Adding up {year}</Text>
                    <BackLink />
                </VStack>
            </Center>
        );
    }
    if (loaded.kind === 'failed') {
        return (
            <Message title={`Could not add up ${year}.`}>
                <Text color="fg.muted">The log file, listed under Support, says what went wrong.</Text>
            </Message>
        );
    }
    if (slides.length === 0) {
        return (
            <Message title={`Not enough to wrap up in ${year} yet.`}>
                <Text color="fg.muted">Tockler needs two weeks of recorded days in a year for this.</Text>
            </Message>
        );
    }
    return (
        <WrappedPlayer
            slides={slides}
            year={year}
            onHide={hide}
            hiddenCount={hiddenIds.length}
            onShowHidden={() => show(hiddenIds)}
        />
    );
};

export function WrappedPage() {
    const params = useParams();
    const year = /^\d{4}$/.test(params.year ?? '') ? Number(params.year) : DateTime.now().year;
    return <WrappedYear key={year} year={year} />;
}
