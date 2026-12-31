import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { getImmediateCoverUrl, resolveCoverUrl } from '../lib/storage';

interface BookCoverProps {
  coverPath: string;
  title: string;
  author?: string;
  className?: string;
  aspectClassName?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({
  coverPath,
  title,
  author,
  className = '',
  aspectClassName = 'aspect-[3/4]',
}) => {
  const [url, setUrl] = useState<string | null>(() => getImmediateCoverUrl(coverPath));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const immediate = getImmediateCoverUrl(coverPath);
    if (immediate) {
      setUrl(immediate);
      setFailed(false);
      return;
    }
    setFailed(false);
    void resolveCoverUrl(coverPath).then((resolved) => {
      if (!active) return;
      setUrl(resolved);
      if (!resolved) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [coverPath]);

  return (
    <div
      className={`relative w-full ${aspectClassName} overflow-hidden rounded-[10px] bg-[#E8F1EE] ${className}`}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#0A7C66] to-[#0B2F29] p-4 text-white">
          <BookOpen className="h-5 w-5 text-[#F5B731]" aria-hidden="true" />
          <div>
            <p className="line-clamp-3 text-xs font-semibold leading-snug">{title}</p>
            {author ? <p className="mt-1 truncate text-[10px] text-white/75">{author}</p> : null}
          </div>
        </div>
      )}
    </div>
  );
};
