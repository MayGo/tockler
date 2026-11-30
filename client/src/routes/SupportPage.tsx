import { Button, Field, Grid, HStack, Input, Text, Textarea, VStack } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { FaGithub, FaRegHeart } from 'react-icons/fa';
import { CardBox } from '../components/CardBox';
import { sendEmail } from '../services/email.service';

const errToString = (err) => (err.text ? err.text : err.toString());

export function SupportPage() {
    const [content, setContent] = useState('');
    const [contentError, setContentError] = useState(false);
    const [emailSent, setEmailSent] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [email, setEmail] = useState('');
    const [sendError, setSendError] = useState('');
    const messageRef = useRef<HTMLTextAreaElement>(null);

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
        <Grid
            templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }}
            gap={4}
            p={4}
            maxW="66rem"
            mx="auto"
            alignItems="start"
        >
            <CardBox title="Contact" divider>
                <form onSubmit={sendForm} noValidate>
                    <VStack gap={4} alignItems="stretch">
                        <Text color="fg.muted">
                            Report a problem, ask for a feature, or say what works and what does not. Messages go
                            straight to the developer.
                        </Text>
                        <Field.Root invalid={contentError} required>
                            <Field.Label>
                                Message
                                <Field.RequiredIndicator />
                            </Field.Label>
                            <Textarea ref={messageRef} value={content} onChange={changeContent} rows={5} />
                            {contentError && <Field.ErrorText>Write a message before sending.</Field.ErrorText>}
                        </Field.Root>
                        <Field.Root>
                            <Field.Label>Your e-mail</Field.Label>
                            <Input type="email" value={email} onChange={changeEmail} autoComplete="email" />
                            <Field.HelperText>Optional. Fill it in if you would like a reply.</Field.HelperText>
                        </Field.Root>
                        <HStack gap={3}>
                            <Button type="submit" loading={isSending} loadingText="Sending">
                                Send message
                            </Button>
                            {emailSent && (
                                <Text color="fg.success" role="status">
                                    Message sent. Thank you.
                                </Text>
                            )}
                        </HStack>
                        {sendError && (
                            <Text color="fg.error" role="alert">
                                {sendError}
                            </Text>
                        )}
                    </VStack>
                </form>
            </CardBox>
            <CardBox title="Support the project" divider>
                <VStack gap={4} alignItems="flex-start">
                    <Text color="fg.muted">
                        Tockler is free and open source. A star on GitHub, a code contribution or a donation all help
                        keep it going.
                    </Text>
                    <HStack gap={2}>
                        <Button
                            variant="outline"
                            onClick={() =>
                                window.electronBridge?.openUrlInExternalWindow('https://github.com/MayGo/tockler')
                            }
                        >
                            <FaGithub />
                            Open on GitHub
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() =>
                                window.electronBridge?.openUrlInExternalWindow('https://github.com/sponsors/MayGo')
                            }
                        >
                            <FaRegHeart />
                            Donate
                        </Button>
                    </HStack>
                </VStack>
            </CardBox>
        </Grid>
    );
}
