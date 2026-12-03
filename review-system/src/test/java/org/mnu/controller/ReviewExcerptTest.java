package org.mnu.controller;

import java.util.Collections;
import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class ReviewExcerptTest {
    @Test public void deleteShowsOneSentenceWhileHomeShowsTheFirstLine() {
        String first = "10월 10일, 문을 닫는 소리가 처음과 다르게 들렸다.";
        String line = first + " 다음에는 그 소리를 기다렸다.";
        String review = "\r\n " + line + "\r\n다음 줄";
        assertEquals(line, ReviewExcerpt.firstLine(review));
        assertEquals(first, ReviewExcerpt.firstSentence(review));
    }

    @Test public void excerptKeepsTheLastWholeEmojiWhenItTruncates() {
        String prefix = String.join("", Collections.nCopies(79, "봄")) + "🌙";
        assertEquals(prefix, ReviewExcerpt.firstSentence(prefix));
        assertEquals(prefix + "…", ReviewExcerpt.firstSentence(prefix + "밤"));
    }

    @Test public void blankReviewsAndLinesWithoutPunctuationAreSupported() {
        assertEquals("", ReviewExcerpt.firstSentence(null));
        assertEquals("", ReviewExcerpt.firstSentence(" \t\r\n"));
        assertEquals("엔딩을 기다리며", ReviewExcerpt.firstSentence("엔딩을 기다리며\n두 번째 줄"));
    }
}
