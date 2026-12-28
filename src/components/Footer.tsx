'use client';

import { useBrand } from '@/config/brand';
import { BUSINESS, FORMER_NAME } from '@/config/brandDefaults';
import Link from 'next/link';

const Footer = () => {
    const brand = useBrand();
    return (
        <footer className="mt-auto border-t border-line bg-surface-sunken py-12 text-ink-soft">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div className="col-span-1 md:col-span-1">
                        <h2 className="mb-4 font-serif text-lg font-bold text-ink">{brand.name}</h2>
                        <p className="text-sm leading-relaxed mb-4">
                            Empowering students with the best tools for exam preparation and learning.
                        </p>
                    </div>

                    <div>
                        <h3 className="mb-4 text-sm font-semibold text-ink">Resources</h3>
                        <ul>
                            <li><Link href="/bundles" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Past Papers</Link></li>
                            <li><Link href="/bundles" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Bundles</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h3 className="mb-4 text-sm font-semibold text-ink">Company</h3>
                        <ul>
                            <li><Link href="/pricing" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Prices</Link></li>
                            <li><Link href="/about" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">About Us</Link></li>
                            <li><Link href="/privacy" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Privacy Policy</Link></li>
                            <li><Link href="/terms" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Terms of Service</Link></li>
                            <li><Link href="/refunds" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Refund Policy</Link></li>
                            <li><Link href="/contact" className="v2-focus inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink">Contact Us</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h3 className="mb-4 text-sm font-semibold text-ink">Contact</h3>
                        <ul>
                            <li>Email: {brand.supportEmail}</li>
                        </ul>
                    </div>
                </div>
                <div className="mt-12 border-t border-line pt-8 text-sm text-center">
                    &copy; {new Date().getFullYear()} {BUSINESS.legalName}. All rights reserved.
                    <p>{brand.name} was previously called {FORMER_NAME}.</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
