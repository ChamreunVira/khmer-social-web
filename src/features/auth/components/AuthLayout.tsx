import React, { useState } from 'react';
import { Heart, MessageCircle, Users } from 'lucide-react';
import BrandLogo, { BrandMark } from '../../../components/ui/BrandLogo';
import authIllustration from '../../../assets/auth-illustration.jpg';

interface AuthLayoutProps {
  children: React.ReactNode;
  headlineKh: string;
  headlineEn: string;
  subtitle: string;
  illustrationUrl?: string;
  illustrationAlt?: string;
}

const DEFAULT_ILLUSTRATION = authIllustration;

const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  headlineKh,
  headlineEn,
  subtitle,
  illustrationUrl = DEFAULT_ILLUSTRATION,
  illustrationAlt = 'People connecting on khsocial',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="min-h-screen w-full bg-page p-4 sm:p-6 lg:p-10">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] w-full max-w-5xl grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface sm:min-h-[calc(100vh-3rem)] lg:min-h-[calc(100vh-5rem)] lg:grid-cols-2">
        {/* Left Side: Illustration */}
        <aside className="hidden flex-col justify-between bg-subtle p-10 lg:flex">
          <div className="flex items-center justify-between">
            <span className="inline-flex select-none items-center gap-2.5">
              <BrandMark size={34} />
              <span className="text-xl font-bold leading-none tracking-tight text-ink">
                kh<span className="text-brand">social</span>
              </span>
            </span>
          </div>

          <div className="my-8 flex flex-col items-center text-center">
            <div className="mb-6 flex aspect-[4/3] w-full max-w-sm items-center justify-center overflow-hidden rounded-xl border border-line bg-surface">
              {!imgFailed ? (
                <img
                  src={illustrationUrl}
                  alt={illustrationAlt}
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 text-muted">
                  <div className="flex items-center gap-3">
                    <span className="rounded-md border border-line bg-subtle p-3.5">
                      <Users size={24} />
                    </span>
                    <span className="rounded-md border border-line bg-subtle p-3.5">
                      <MessageCircle size={24} />
                    </span>
                    <span className="rounded-md border border-line bg-subtle p-3.5">
                      <Heart size={24} />
                    </span>
                  </div>
                  <p className="text-xs font-medium">Connect · Share · Inspire</p>
                </div>
              )}
            </div>

            <h2 className="max-w-sm text-xl font-bold leading-normal tracking-tight text-ink">{headlineKh}</h2>
            <p className="mt-1 text-sm font-semibold text-secondary">{headlineEn}</p>
            <p className="mt-2.5 max-w-xs text-[15px] leading-relaxed text-muted">{subtitle}</p>
          </div>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>© {new Date().getFullYear()} khsocial</span>
            <span>Share moments together</span>
          </div>
        </aside>

        {/* Right Side: Form */}
        <main className="flex flex-col justify-center p-6 sm:p-10 lg:p-11">
          <div className="mb-6 flex justify-center lg:hidden">
            <BrandLogo size="lg" />
          </div>
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </main>
      </div>
    </section>
  );
};

export default AuthLayout;
