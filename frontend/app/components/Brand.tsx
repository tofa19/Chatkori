import Image from 'next/image';
import Link from 'next/link';

export default function Brand() {
  return <Link href="/" className="brand" aria-label="Chatকরি home">
    <Image src="/chatkori-symbol.png" alt="" width={42} height={42} className="brand-mark" />
    <span className="brand-word">Chatকরি</span>
  </Link>;
}
