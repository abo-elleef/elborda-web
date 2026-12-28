# frozen_string_literal: true

# ورد الفاتح "السبع المثاني": the Fatiha, a set number of times after each
# prayer. Safe to run again: it does nothing once the werd exists. To add it to
# a database that is already seeded:
#
#   bin/rails runner db/seeds/werd_al_fatih.rb

lines = [
  '﴿بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ۝١ ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ۝٢ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ۝٣ مَٰلِكِ يَوْمِ ٱلدِّينِ ۝٤ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝٥ ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ ۝٦ صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ ۝٧﴾',
  "بعد صلاة الصبح\n(٣٠ مرة)",
  "بعد صلاة الظهر\n(٢٥ مرة)",
  "بعد صلاة العصر\n(٢٠ مرة)",
  "بعد صلاة المغرب\n(١٥ مرة)",
  "بعد صلاة العشاء\n(١٠ مرات)"
]

Werd.transaction do
  unless Werd.exists?(name: 'ورد الفاتح')
    werd = Werd.create!(name: 'ورد الفاتح', desc: 'السبع المثاني', published: true)
    lines.each.with_index(1) { |body, sort| werd.lines.create!(body: body, sort: sort) }
  end
end
