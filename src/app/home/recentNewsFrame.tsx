"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnnouncementDTO } from "../api/announcements/announcementDTO";
import { RoundedFrame } from "../common/frame/roundedFrame";
import { renderMessageWithLinks } from "../common/text/renderMessageWithLinks";
import { ContactInformation } from "../common/contactInformation/contactInformation";

type RecentNewsFrameProps = {
  announcements: AnnouncementDTO[];
  emptyState?: string;
  title?: string;
  showOnlyCurrent?: boolean;
  autoAdvanceMs?: number;
  frameClassName?: string;
  isLoading?: boolean;
};

type TouchStart = { x: number; y: number };

const defaultEmptyState = `Aktuell liegen keine Meldungen vor.\nBei Fragen erreichen Sie uns per [E-Mail](${ContactInformation.emailLink}) oder telefonisch unter [${ContactInformation.telephoneDisplay}](${ContactInformation.telephoneLink})`;

const announcementDateFormat = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Europe/Berlin",
});

function AnnouncementDate({ date }: { date?: string }) {
  if (!date) return null;
  const publishedAt = new Date(date);
  if (Number.isNaN(publishedAt.getTime())) return null;

  return (
    <time
      dateTime={publishedAt.toISOString()}
      className="mb-2 block text-right text-xs font-normal text-gray-500"
    >
      {announcementDateFormat.format(publishedAt)}
    </time>
  );
}

export function RecentNewsFrame({
  announcements,
  emptyState = defaultEmptyState,
  title = "Aktuelles",
  showOnlyCurrent = false,
  autoAdvanceMs = 13000,
  frameClassName,
  isLoading = false,
}: RecentNewsFrameProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const touchStartRef = useRef<TouchStart | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const canInteract = useMemo(
    () => announcements.length >= 2 && !showOnlyCurrent,
    [announcements.length, showOnlyCurrent],
  );

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % announcements.length);
  }, [announcements.length]);

  const goToPrev = useCallback(() => {
    setActiveIndex(
      (prev) => (prev - 1 + announcements.length) % announcements.length,
    );
  }, [announcements.length]);

  const resetTouch = useCallback(() => {
    touchStartRef.current = null;
    touchEndXRef.current = null;
  }, []);

  const handlePointerEnter = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") setIsPaused(true);
  }, []);
  const handlePointerLeave = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") setIsPaused(false);
  }, []);

  const handleTouchCancel = useCallback(() => {
    resetTouch();
    setIsPaused(false);
  }, [resetTouch]);

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!canInteract) return;

      const touch = event.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      touchEndXRef.current = touch.clientX;
      setIsPaused(true);
    },
    [canInteract],
  );

  const handleTouchMove = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!touchStartRef.current) return;
      touchEndXRef.current = event.touches[0].clientX;
    },
    [],
  );

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!canInteract) {
        resetTouch();
        setIsPaused(false);
        return;
      }

      const start = touchStartRef.current;
      const endX = touchEndXRef.current;
      const endTouch = event.changedTouches[0];

      if (!start || endX === null) {
        resetTouch();
        setIsPaused(false);
        return;
      }

      const deltaX = endX - start.x;
      const deltaY = endTouch.clientY - start.y;

      const swipeThreshold = 40;
      const isHorizontalSwipe =
        Math.abs(deltaX) > swipeThreshold &&
        Math.abs(deltaX) > Math.abs(deltaY);

      if (isHorizontalSwipe) {
        if (deltaX < 0) goToNext();
        else goToPrev();
      }

      resetTouch();
      setIsPaused(false);
    },
    [canInteract, goToNext, goToPrev, resetTouch],
  );

  useEffect(() => {
    if (showOnlyCurrent) setActiveIndex(0);
  }, [showOnlyCurrent]);

  useEffect(() => {
    if (announcements.length < 2) return;
    if (showOnlyCurrent || autoAdvanceMs <= 0) return;

    let timeout: ReturnType<typeof setTimeout>;
    const restartTimer = () => {
      clearTimeout(timeout);
      if (!document.hidden && !isPaused) {
        timeout = setTimeout(goToNext, autoAdvanceMs);
      }
    };
    const handlePageReturn = () => {
      // A suspended page may never receive touchend or pointerleave.
      resetTouch();
      setIsPaused(false);
      restartTimer();
    };

    restartTimer();
    document.addEventListener("visibilitychange", handlePageReturn);
    window.addEventListener("pageshow", handlePageReturn);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", handlePageReturn);
      window.removeEventListener("pageshow", handlePageReturn);
    };
  }, [
    activeIndex,
    announcements.length,
    isPaused,
    showOnlyCurrent,
    autoAdvanceMs,
    goToNext,
    resetTouch,
  ]);

  useEffect(() => {
    if (activeIndex >= announcements.length) setActiveIndex(0);
  }, [activeIndex, announcements.length]);

  const isSingle = announcements.length <= 1 || showOnlyCurrent;

  return (
    <RoundedFrame
      title={title}
      className={frameClassName}
      bodyClassName={`${isSingle ? "p-3 sm:p-4" : "py-3 sm:py-4"}`}
    >
      <div
        className="w-full text-sm vs:text-md sm:text-lg font-light"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        {isLoading ? (
          <div className="flex items-center gap-3 rounded-xl p-3 sm:p-4">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-practiceRed/30 border-t-practiceRed"
              aria-hidden="true"
            />
            <span className="text-textGrey">
              Aktuelle Meldungen werden geladen...
            </span>
          </div>
        ) : announcements.length === 0 ? (
          <div className="rounded-xl p-3 sm:p-4">
            {renderMessageWithLinks(emptyState)}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative w-full overflow-hidden rounded-xl">
              {showOnlyCurrent ? (
                <div
                  className={`rounded-xl p-3 sm:p-4 ${isSingle ? "" : "bg-white/60"}`}
                >
                  <AnnouncementDate date={announcements[activeIndex]?.date} />
                  <p className="text-textGrey">
                    {renderMessageWithLinks(
                      announcements[activeIndex]?.message ?? "",
                    )}
                  </p>
                </div>
              ) : (
                <div
                  className="flex w-full transition-transform duration-500 ease-out will-change-transform"
                  style={{
                    transform: `translate3d(-${activeIndex * 100}%,0,0)`,
                  }}
                >
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="w-full min-w-full flex-shrink-0 px-3 sm:px-4"
                    >
                      <div
                        className={`rounded-xl ${isSingle ? "" : "p-4 bg-white/60"}`}
                      >
                        <AnnouncementDate date={a.date} />
                        <p className="text-textGrey">
                          {renderMessageWithLinks(a.message)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!showOnlyCurrent && announcements.length > 1 ? (
              <div className="flex items-center justify-center gap-2">
                {announcements.map((announcement, index) => (
                  <button
                    key={announcement.id}
                    onClick={() => setActiveIndex(index)}
                    className={`h-2.5 w-2.5 rounded-full transition ${
                      index === activeIndex
                        ? "bg-practiceRed shadow-[0_0_0_4px_rgba(155,44,78,0.15)]"
                        : "bg-gray-400 hover:bg-practiceGrey/60"
                    }`}
                    aria-label={`Meldung ${index + 1} anzeigen`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </RoundedFrame>
  );
}
