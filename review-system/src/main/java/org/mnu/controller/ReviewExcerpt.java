package org.mnu.controller;

import java.text.BreakIterator;
import java.util.Locale;
import java.util.Objects;

/** 감상 목록과 삭제 확인에 표시할 짧은 본문. */
final class ReviewExcerpt {
    private static final int MAX_CODE_POINTS = 80;

    private ReviewExcerpt() {}

    static String firstLine(Object review) {
        String line = Objects.toString(review, "").trim().split("\\R", 2)[0];
        if (line.codePointCount(0, line.length()) <= MAX_CODE_POINTS) return line;
        return line.substring(0, line.offsetByCodePoints(0, MAX_CODE_POINTS)) + "…";
    }

    static String firstSentence(Object review) {
        String line = firstLine(review);
        if (line.isEmpty()) return line;
        BreakIterator sentences = BreakIterator.getSentenceInstance(Locale.KOREAN);
        sentences.setText(line);
        return line.substring(0, sentences.next()).trim();
    }
}
