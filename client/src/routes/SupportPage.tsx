import {
    Box,
    Button,
    chakra,
    Field,
    Flex,
    Grid,
    HStack,
    Input,
    Link,
    Text,
    Textarea,
    VisuallyHidden,
    VStack,
} from '@chakra-ui/react';
import { MouseEvent, ReactNode, useId, useRef, useState } from 'react';
import { FaGithub, FaRegHeart } from 'react-icons/fa';
import { LuCheck, LuCopy, LuExternalLink, LuPlus } from 'react-icons/lu';
import { Link as RouterLink } from 'react-router-dom';
import { CardBox } from '../components/CardBox';
import { useAppVersion } from '../components/Settings/AppVersion';
import { useLogPath } from '../components/Settings/logPath';
import { useManagedPolicy } from '../hooks/useManagedPolicy';
import { sendEmail } from '../services/email.service';
import '../types/electron-bridge';

const errToString = (err) => (err.text ? err.text : err.toString());

const SYSTEM_NAMES: Record<string, string> = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };

const Detail = ({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) => (
    <Box minW={0} gridColumn={wide ? '1 / -1' : undefined}>
        <Text as="dt" textStyle="xs" color="fg.muted">
            {label}
        </Text>
        <Text as="dd" m={0} wordBreak="break-all">
            {children}
        </Text>
    </Box>
);

const BROWSER_HINT = 'Opens in your browser';

interface BrowserLinkProps {
    href: string;
    /** The id of the text that says where the link opens. */
    hintId: string;
    children: ReactNode;
}

/** A link to a website, drawn as a button. It opens in the system browser, never in the app's own window. */
const BrowserLink = ({ href, hintId, children }: BrowserLinkProps) => {
    const open = (event: MouseEvent<HTMLAnchorElement>) => {
        const bridge = window.electronBridge;
        // The app refuses to load another site in its window, so the click is handed to the system browser.
        // Outside the app there is no bridge, and the link works as any link does.
        if (bridge) {
            event.preventDefault();
            bridge.openUrlInExternalWindow(href);
        }
    };

    return (
        // Button adds type="button", which on a link would be read as the type of the page it leads to.
        <Button variant="outline" asChild type={undefined}>
            <a
                href={href}
                target="_blank"
                rel="noreferrer"
                title={BROWSER_HINT}
                aria-describedby={hintId}
                onClick={open}
            >
                {children}
                <LuExternalLink aria-hidden />
            </a>
        </Button>
    );
};

/** What the developer asks for first when something is wrong, ready to copy into a message. */
const ReportDetails = ({ onAddToMessage }: { onAddToMessage: (details: string) => void }) => {
    const version = useAppVersion();
    const logPath = useLogPath();
    const [copied, setCopied] = useState(false);
    const platform = window.electronBridge?.platform ?? '';
    const system = SYSTEM_NAMES[platform] ?? platform;
    const details = `Tockler ${version}, ${system}`;

    const copyDetails = async () => {
        try {
            await navigator.clipboard.writeText(details);
            setCopied(true);
            setTimeout(() => setCopied(false), 3000);
        } catch (error) {
            console.error('Could not copy the details', error);
        }
    };

    return (
        <CardBox title="Details for a problem report">
            <VStack gap={4} alignItems="stretch">
                <Grid as="dl" m={0} templateColumns="minmax(0, 1fr) minmax(0, 1fr)" gap={3}>
                    <Detail label="Version">{version || '…'}</Detail>
                    <Detail label="System">{system || '…'}</Detail>
                    <Detail label="Log file" wide>
                        {logPath ?? '…'}
                    </Detail>
                </Grid>
                <Text color="fg.muted">
                    The log is written only while “Write a log file” is on in{' '}
                    <Link asChild color="brand.fg" textDecoration="underline">
                        <RouterLink to="/app/settings" state={{ section: 'general' }}>
                            Settings
                        </RouterLink>
                    </Link>
                    . Turn it on, restart Tockler and repeat the problem. The contact form sends text only, so paste the
                    lines around the problem into your message, or attach the file to an issue on GitHub.
                </Text>
                <HStack gap={2} flexWrap="wrap">
                    <Button variant="outline" onClick={() => onAddToMessage(details)}>
                        <LuPlus />
                        Add to message
                    </Button>
                    <Button variant="outline" onClick={copyDetails}>
                        {copied ? <LuCheck /> : <LuCopy />}
                        {copied ? 'Copied' : 'Copy details'}
                    </Button>
                </HStack>
            </VStack>
        </CardBox>
    );
};

export function SupportPage() {
    const [content, setContent] = useState('');
    const [contentError, setContentError] = useState(false);
    const [emailSent, setEmailSent] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [email, setEmail] = useState('');
    const [sendError, setSendError] = useState('');
    const messageRef = useRef<HTMLTextAreaElement>(null);
    const browserHintId = useId();
    const isFormOff = useManagedPolicy().feedbackForm === false;

    const changeContent = (e) => {
        const { value } = e.target;
        setContent(value);
        setSendError('');
        if (value) {
            setContentError(false);
        }
    };

    const changeEmail = (e) => {
        const { value } = e.target;
        setEmail(value);
        setSendError('');
    };

    // Puts the version and system at the end of the message, once, and hands the caret back to the message.
    const addDetailsToMessage = (details: string) => {
        setContent((current) =>
            current.includes(details) ? current : `${current.trimEnd()}${current.trim() ? '\n\n' : ''}${details}\n`,
        );
        setContentError(false);
        messageRef.current?.focus();
    };

    const sendForm = async (event) => {
        event.preventDefault();
        if (!content.trim()) {
            setContentError(true);
            messageRef.current?.focus();
            return;
        }
        try {
            setIsSending(true);
            setSendError('');
            setEmailSent(false);
            await sendEmail({ reply_to: email, message: content });
            setEmailSent(true);
            setContent('');
            setContentError(false);
        } catch (err) {
            console.error('Email send error!', err);
            setSendError(`The message was not sent: ${errToString(err)}. Check your connection and send it again.`);
        }
        setIsSending(false);
    };

    return (
        // The same reading width as Settings: the form on the left, what goes with it stacked beside it.
        <Grid
            templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }}
            gap={4}
            p={4}
            maxW="66rem"
            mx="auto"
            // Side by side, the two columns end on one line: the shorter one grows to the taller.
            alignItems={{ base: 'start', lg: 'stretch' }}
        >
            <CardBox title="Contact" fillBody>
                {/* Where the card is taller than the form, the message box takes the height that is left. */}
                {isFormOff && <Text>Your organisation has turned off the contact form.</Text>}
                <chakra.form onSubmit={sendForm} noValidate h="100%" hidden={isFormOff}>
                    <VStack gap={4} alignItems="stretch" h="100%">
                        <Text color="fg.muted">
                            Report a problem, ask for a feature, or say what works and what does not. Messages go
                            straight to the developer.
                        </Text>
                        <Field.Root invalid={contentError} required flex="1 0 auto">
                            <Field.Label>
                                Message
                                <Field.RequiredIndicator />
                            </Field.Label>
                            <Textarea
                                ref={messageRef}
                                value={content}
                                onChange={changeContent}
                                rows={5}
                                // Never shorter than its five rows.
                                flex="1 0 auto"
                            />
                            {contentError && <Field.ErrorText>Write a message before sending.</Field.ErrorText>}
                        </Field.Root>
                        <Field.Root>
                            <Field.Label>Your e-mail</Field.Label>
                            <Input type="email" value={email} onChange={changeEmail} autoComplete="email" />
                            <Field.HelperText>Optional. Fill it in if you would like a reply.</Field.HelperText>
                        </Field.Root>
                        {/* The button ends the form at its right edge, as Save does in the task editor. What
                            came of sending stands in the same row and ends beside the button, where the eye
                            already is. */}
                        <Flex gap={3} alignItems="center">
                            <Box flex="1" minW={0} textAlign="end">
                                {emailSent && (
                                    <Text color="fg.success" role="status">
                                        Message sent. Thank you.
                                    </Text>
                                )}
                                {sendError && (
                                    <Text color="fg.error" role="alert">
                                        {sendError}
                                    </Text>
                                )}
                            </Box>
                            <Button type="submit" flexShrink={0} loading={isSending} loadingText="Sending">
                                Send message
                            </Button>
                        </Flex>
                    </VStack>
                </chakra.form>
            </CardBox>
            <VStack gap={4} alignItems="stretch" minW={0}>
                {/* The details go with the form, so they come first; in one column they follow it directly. */}
                <ReportDetails onAddToMessage={addDetailsToMessage} />
                {/* The last card takes what height the column has left, should the form be the taller. */}
                <CardBox title="Support the project" flex="1">
                    <VStack gap={4} alignItems="flex-start">
                        <Text color="fg.muted">
                            Tockler is free and open source. A star on GitHub, a code contribution or a donation all
                            help keep it going.
                        </Text>
                        <HStack gap={2}>
                            <BrowserLink href="https://github.com/MayGo/tockler" hintId={browserHintId}>
                                <FaGithub />
                                Open on GitHub
                            </BrowserLink>
                            <BrowserLink href="https://github.com/sponsors/MayGo" hintId={browserHintId}>
                                <FaRegHeart />
                                Donate
                            </BrowserLink>
                            <VisuallyHidden id={browserHintId}>{BROWSER_HINT}</VisuallyHidden>
                        </HStack>
                    </VStack>
                </CardBox>
            </VStack>
        </Grid>
    );
}
