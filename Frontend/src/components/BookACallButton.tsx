"use client";

import { motion } from "framer-motion";
import { CalendarDays } from "lucide-react";

export function BookACallButton() {
  return (
    <motion.a
      href={process.env.NEXT_PUBLIC_CAL_URL}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.8 }}
      whileHover={{ scale: 1.05, transition: { type: "spring", stiffness: 350, damping: 20 } }}
      whileTap={{ scale: 0.96, transition: { duration: 0.1 } }}
      className="hidden [@media(min-width:980px)]:flex fixed bottom-[3.3rem] right-6 z-50 items-center gap-2.5 rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-lg transition-shadow duration-300 hover:shadow-primary/30"
    >
      <CalendarDays className="w-4 h-4 shrink-0" />
      Book a Call
    </motion.a>
  );
}
