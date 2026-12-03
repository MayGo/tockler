import { Button, Flex, Text } from '@chakra-ui/react';

/** Says that nothing is being recorded, with the way back. */
export const RecordingPausedNotice = ({ onResume }: { onResume: () => void }) => (
    <Flex
        role="status"
        alignItems="center"
        justifyContent="space-between"
        gap={3}
        px={4}
        py={2}
        bg="bg.muted"
        borderBottomWidth="1px"
        borderColor="border"
    >
        <Text>Recording is paused. It resumes when you say so, or when Tockler starts again.</Text>
        <Button size="sm" flexShrink={0} onClick={onResume}>
            Resume recording
        </Button>
    </Flex>
);
