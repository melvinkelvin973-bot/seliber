import React from 'react';
import { BookX } from 'lucide-react';

interface NotFoundPageProps {
  onGoHome: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onGoHome }) => {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] border border-[#DDE7E4] bg-white text-[#4C6B64]">
        <BookX className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-bold text-[#0B2F29]">Page not found</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#4C6B64]">
        The page you are looking for does not exist or may have been moved.
      </p>
      <button
        type="button"
        onClick={onGoHome}
        className="mt-6 min-h-[46px] rounded-[12px] bg-[#0A7C66] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83]"
      >
        Back to store
      </button>
    </div>
  );
};
