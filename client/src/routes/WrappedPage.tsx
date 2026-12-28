import { Button, Center, Spinner, Text, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { buildPatternSlides, isFromTitles } from '../components/Wrapped/patternSlides';
import { buildSlides } from '../components/Wrapped/slides';
import { WrappedPlayer } from '../components/Wrapped/WrappedPlayer';
import { Logger } from '../logger';
import { Finding, getWrapped, getWrappedPatterns, WrappedStats } from '../services/wrapped.api';

type Loaded = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; stats: WrappedStats };

const TITLES_KEY = 'tockler-wrapped-titles';

function loadWithTitles() {
    try {
        return localStorage.getItem(TITLES_KEY) === 'yes';
    } catch {
        return false;
    }
}

function saveWithTitles(withTitles: boolean) {
    try {
        localStorage.setItem(TITLES_KEY, withTitles ? 'yes' : 'no');
    } catch (error) {
        Logger.error('Could not keep the choice', error);
    }
}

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
    const [isSearching, setIsSearching] = useState(true);
    const [withTitles, setWithTitles] = useState(loadWithTitles);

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
        setIsSearching(true);
        getWrappedPatterns(year, withTitles)
            .then((found) => isCurrent && setFindings(found))
            .catch((error) => Logger.error('Could not look for patterns', error))
            .finally(() => isCurrent && setIsSearching(false));
        return () => {
            isCurrent = false;
        };
    }, [year, withTitles, isReady]);

    const slides = useMemo(
        () => (loaded.kind === 'ready' ? buildSlides(loaded.stats, buildPatternSlides(findings, year)) : []),
        [loaded, findings, year],
    );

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
            withTitles={withTitles}
            onWithTitlesChange={(next) => {
                saveWithTitles(next);
                if (!next) {
                    // What came from titles goes at once, not when the new search is done.
                    setFindings(findings.filter((finding) => !isFromTitles(finding)));
                }
                setWithTitles(next);
            }}
            isSearching={isSearching}
        />
    );
};

export function WrappedPage() {
    const params = useParams();
    const year = /^\d{4}$/.test(params.year ?? '') ? Number(params.year) : DateTime.now().year;
    return <WrappedYear key={year} year={year} />;
}
