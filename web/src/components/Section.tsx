import type { ReactNode } from 'react';

/** 使い方・プライバシーポリシーなど説明ページの白い囲い節 */
export default function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-lg p-4 shadow-sm">
      <h3 className="font-bold text-base mb-2 text-gray-800">{title}</h3>
      {children}
    </section>
  );
}
