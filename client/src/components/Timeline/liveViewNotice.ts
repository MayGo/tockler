let quietPauses = 0;

/** The next pause of live view is a side effect of working elsewhere on the page and needs no notice. */
export const pauseQuietly = () => {
    quietPauses += 1;
};

/** True once for each pause announced with `pauseQuietly`. */
export const consumeQuietPause = () => {
    if (quietPauses === 0) {
        return false;
    }
    quietPauses -= 1;
    return true;
};
