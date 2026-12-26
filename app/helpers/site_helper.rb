# frozen_string_literal: true

# View helpers for the public reading pages.
module SiteHelper
  EASTERN_DIGITS = '٠١٢٣٤٥٦٧٨٩'
  PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
  DIACRITICS = /[\u064B-\u065F\u0670\u0640]/
  # Below this a counter is more work than counting on your fingers.
  COUNTER_FROM = 10
  WEEKDAYS = { 'احد' => 0, 'اثنين' => 1, 'ثلاثاء' => 2, 'اربعاء' => 3, 'خميس' => 4, 'جمعه' => 5, 'سبت' => 6 }.freeze

  def text_direction
    I18n.locale == :ar ? 'rtl' : 'ltr'
  end

  # Digits as the reader's language writes them.
  def local_number(number)
    I18n.locale == :ar ? number.to_s.tr('0-9', EASTERN_DIGITS) : number.to_s
  end

  def verses_count(number)
    return t('site.verses', count: number) unless I18n.locale == :ar
    return 'بيت واحد' if number == 1
    return 'بيتان' if number == 2

    word = case number % 100
           when 3..10 then 'أبيات'
           when 11..99 then 'بيتًا'
           else 'بيت'
           end
    "#{local_number(number)} #{word}"
  end

  # ---- Recordings

  def listen_url(link)
    url = link.link.to_s
    return url + (url.include?('?') ? '&' : '?') + 'autoplay=1' if link.you_tube?

    url = url.gsub(/([?&])(auto_play|visual)=[^&]*/) { Regexp.last_match(1) }.gsub(/&{2,}/, '&').sub('?&', '?').chomp('&')
    "#{url}&auto_play=false&visual=false"
  end

  # ---- Poems and chapters

  def ordered_chapters(poem)
    poem.chapters.sort_by(&:id)
  end

  # Numbers for the chapter list, up to the last "الفصل ...": the Burda is
  # followed by two separate poems, which are not chapters of it.
  def chapter_numbers(chapters)
    last = chapters.rindex { |chapter| chapter.read_attribute(:name).to_s.include?('الفصل') } || -1
    chapters[0..last].each.with_index(1).to_h { |chapter, number| [chapter.id, number] }
  end

  # The subject says more than "الفصل الثالث", so it leads when there is one.
  def chapter_subject(chapter)
    chapter.desc.to_s.strip.chomp('.').presence || chapter.name
  end

  def chapter_heading(poem, chapter)
    poem.chapters.size > 1 ? chapter.name : poem.name
  end

  def neighbour_chapter(poem, chapter, step)
    chapters = ordered_chapters(poem)
    index = chapters.index(chapter).to_i + step
    index.negative? ? nil : chapters[index]
  end

  def neighbour_poem(poem, step)
    poems = Poem.published
    step.positive? ? poems.where('id > ?', poem.id).order(:id).first : poems.where('id < ?', poem.id).order(id: :desc).first
  end

  # ---- Awrad

  def plain_arabic(text)
    text.to_s.gsub(DIACRITICS, '').tr('أإآٱ', 'ا').tr('ة', 'ه')
  end

  # The repetitions worth a tap counter, or nil. Lines that give a choice
  # ("٧ أو ٧٠ مرة") or several numbers stay as plain text.
  def counter_goal(line)
    goals = line.body.to_s.scan(/\(([^()]*)\)/).flatten.map { |note| goal_in(note) }.compact
    goals.first if goals.one?
  end

  # Escapes the text, then marks repetitions and Quran.
  def dhikr_text(body)
    html = mark_quran(h(body.to_s.strip).to_str)
    html = html.gsub(/\([^()]{1,60}\)/) { |note| times?(note) ? content_tag(:span, note[1..-2].strip.html_safe, class: 'times') : note }
    html.gsub(/\r?\n/, '<br>').html_safe
  end

  def neighbour_object(object, step)
    list = object.class.published.to_a
    index = list.index(object)
    return if index.nil? || (index + step).negative?

    list[index + step]
  end

  def object_path(object)
    "/#{object.class.name.downcase.pluralize}/#{object.id}?locale=#{I18n.locale}"
  end

  def weekday_of(dalael)
    name = plain_arabic(dalael.read_attribute(:name))
    WEEKDAYS.find { |day, _| name.end_with?(day) }&.last
  end

  # Every day of Dala'il al-Khayrat starts with دعاء الاستفتاح, which is kept
  # as a record of its own.
  def opening_lines(object)
    return [] unless object.is_a?(Dalael) && weekday_of(object)

    opening = Dalael.published.detect { |dalael| plain_arabic(dalael.read_attribute(:name)).include?('استفتاح') }
    opening ? opening.lines.to_a : []
  end

  private

  # Quran is what stands between ﴿ and ﴾. Lines without brackets are recognised
  # by their signs: up to the last numbered ۝, or, when there are only pause
  # signs, the whole line but its closing "(ثلاثا)". Unsigned verses need ﴿ ﴾.
  def mark_quran(html)
    return html.gsub(/﴿[^﴾]*﴾/) { |ayah| ayah_span(ayah) } if html.include?('﴿')

    signed = html.match(/\A.*\u06DD\s*[٠-٩۰-۹\d]*/m)
    return ayah_span(signed[0]) + signed.post_match if signed
    return html unless html.match?(/[\u06D6-\u06DB]/)

    ayah, note = html.match(/\A(.*?)(\s*\([^()]*\)[^()]*)?\z/m).captures
    "#{ayah_span(ayah)}#{note}"
  end

  def ayah_span(text)
    content_tag(:span, text.html_safe, class: 'ayah').to_str
  end

  # "(ثلاثاً)", "(١٠٠ مرة)", "(٣ مرات الصبح والمغرب)": how often to say the line.
  def times?(note)
    plain_arabic(note).match?(/مره|مرات|ثلاثا|اربعا|سبعا|عشرا/) || note.match?(/\A\([٠-٩۰-۹]{2,3}\)\z/)
  end

  def goal_in(note)
    latin = note.tr(EASTERN_DIGITS, '0-9').tr(PERSIAN_DIGITS, '0-9')
    numbers = latin.scan(/\d+/).map(&:to_i)
    return unless numbers.one? && numbers.first >= COUNTER_FROM

    numbers.first if plain_arabic(latin).match?(/مر[ها]/)
  end
end
