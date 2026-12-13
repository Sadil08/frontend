import PublicShell from '../PublicShell';
import MarkedExample from '../landing/MarkedExample';
import AuthFormV2 from './AuthFormV2';

/** One card on the desk. From the large breakpoint a small marked example sits beside it, so the card is not an empty page. */
export default function AuthLayoutV2({ isRegister }: { isRegister: boolean }) {
  return (
    <PublicShell compact>
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-[14px] py-8 md:px-6 md:py-12 lg:grid-cols-[420px_1fr] lg:items-start lg:gap-12 lg:px-8">
        <div className="mx-auto w-full max-w-[420px] lg:mx-0">
          <AuthFormV2 isRegister={isRegister} />
        </div>
        <div className="hidden lg:block" aria-label="A marked example">
          <MarkedExample compact />
        </div>
      </div>
    </PublicShell>
  );
}
