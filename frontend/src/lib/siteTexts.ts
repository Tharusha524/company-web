import { useCallback } from 'react'
import { useSettings } from './queries'

/**
 * Every piece of website wording that does not belong to a product, service, page or
 * setting. The default is shown until an admin changes it in Admin → Website texts.
 * `{name}` is replaced with the product/service/industry name where it is used.
 */
interface TextDef {
  group: string
  label: string
  default: string
  long?: boolean
}

const t = (group: string, label: string, value: string, long = false): TextDef => ({
  group,
  label,
  default: value,
  long,
})

const HOME = 'Home page'
const PRODUCTS = 'Products page'
const PRODUCT = 'Each product page'
const SERVICES = 'Services page'
const SERVICE = 'Each service page'
const INDUSTRIES = 'Industries page'
const INDUSTRY = 'Each industry page'
const PROJECTS = 'Projects (case studies)'
const INSIGHTS = 'Insights (articles)'
const CAREERS = 'Careers'
const CONTACT = 'Contact page'
const QUOTE = 'Request a quote page'
const SHARED = 'Shared parts (footer, call-to-action, messages)'
const NOTICES = 'Buttons and notices (WhatsApp, cookies, menu)'
const BOOKING = 'Book a demo (calendar)'
const PRICING = 'Pricing page'
const FINDER = 'Product finder quiz'
const ASSISTANT = 'Chat assistant'
const CALC = 'Price and savings calculators'
const EVENTS = 'Online workshops and video tutorials'
const REFER = 'Recommend a friend'
const NEWS = 'Newsletter'
const EXTRAS = 'Product page extras (video, brochure, prices)'
const AGENT = 'Agent mode (3D voice agent)'

export const TEXTS = {
  'home.process.hint': t(HOME, 'Hint under “How we work” (large screens)', 'Scroll to continue'),

  'products.seo.title': t(PRODUCTS, 'Browser tab / Google title', 'Products'),
  'products.seo.description': t(
    PRODUCTS,
    'Google description',
    'ERP, POS, payroll, gym management and daily KPI software by DIO Solutions.',
    true,
  ),
  'products.hero.eyebrow': t(PRODUCTS, 'Top label', 'Product suite'),
  'products.hero.title': t(PRODUCTS, 'Main heading', 'Software that runs your daily operations'),
  'products.hero.text': t(
    PRODUCTS,
    'Intro text',
    'Choose the system you need today and connect more as your business grows.',
    true,
  ),
  'products.list.eyebrow': t(PRODUCTS, 'Product list label', 'All products'),
  'products.list.title': t(PRODUCTS, 'Product list heading', 'Find the right system for your business'),
  'products.empty.title': t(PRODUCTS, 'When there are no products: heading', 'Our product pages are coming soon'),
  'products.empty.text': t(
    PRODUCTS,
    'When there are no products: text',
    'Contact us to learn about our software today.',
  ),
  'products.cta.title': t(PRODUCTS, 'Bottom band heading', 'Not sure which system you need?'),
  'products.cta.text': t(
    PRODUCTS,
    'Bottom band text',
    'Tell us how your business works and we will recommend the right setup.',
    true,
  ),
  'products.cta.button': t(PRODUCTS, 'Bottom band button', 'Request a quote'),

  'product.hero.badge': t(PRODUCT, 'Top label when no category is set', 'DIO product'),
  'product.hero.primary': t(PRODUCT, 'Main button', 'Request a demo'),
  'product.hero.secondary': t(PRODUCT, 'Second button', 'Talk to our team'),
  'product.tour.eyebrow': t(PRODUCT, 'Screenshots label', 'Inside the system'),
  'product.tour.title': t(PRODUCT, 'Screenshots heading', 'See {name} in action'),
  'product.mobile.eyebrow': t(PRODUCT, 'Phone screenshots label', 'Mobile app'),
  'product.mobile.title': t(PRODUCT, 'Phone screenshots heading', 'Your business in your pocket'),
  'product.overview.eyebrow': t(PRODUCT, 'Overview label', 'Overview'),
  'product.overview.title': t(PRODUCT, 'Overview heading', 'About {name}'),
  'product.features.eyebrow': t(PRODUCT, 'Features label', 'Features'),
  'product.features.title': t(PRODUCT, 'Features heading', 'What you can do'),
  'product.benefits.eyebrow': t(PRODUCT, 'Benefits label', 'Benefits'),
  'product.benefits.title': t(PRODUCT, 'Benefits heading', 'Why businesses choose {name}'),
  'product.industries.eyebrow': t(PRODUCT, 'Industries label', 'Industries'),
  'product.industries.title': t(PRODUCT, 'Industries heading', 'Where it fits best'),
  'product.process.eyebrow': t(PRODUCT, 'Delivery steps label', 'How we deliver it'),
  'product.process.title': t(PRODUCT, 'Delivery steps heading', 'From first visit to go-live'),
  'product.faq.eyebrow': t(PRODUCT, 'FAQ label', 'FAQ'),
  'product.faq.title': t(PRODUCT, 'FAQ heading', 'Common questions'),
  'product.related.eyebrow': t(PRODUCT, 'Other products label', 'More from DIO'),
  'product.related.title': t(PRODUCT, 'Other products heading', 'Systems that work together'),
  'product.cta.title': t(PRODUCT, 'Bottom band heading', 'See {name} for your business'),
  'product.cta.text': t(
    PRODUCT,
    'Bottom band text',
    'Book a free demo and our team will show you how it works with your products, branches and staff.',
    true,
  ),

  'services.seo.title': t(SERVICES, 'Browser tab / Google title', 'Services'),
  'services.seo.description': t(
    SERVICES,
    'Google description',
    'On-site requirement analysis, development and customization, staff training and after-sales support from DIO Solutions.',
    true,
  ),
  'services.hero.eyebrow': t(SERVICES, 'Top label', 'Services'),
  'services.hero.title': t(SERVICES, 'Main heading', 'One team from first visit to long-term support'),
  'services.hero.text': t(
    SERVICES,
    'Intro text',
    'We visit your business, build the system around how you work, train your team and stay with you after go-live.',
    true,
  ),
  'services.list.eyebrow': t(SERVICES, 'Service list label', 'What we do'),
  'services.list.title': t(SERVICES, 'Service list heading', 'Services included with every DIO system'),
  'services.empty.title': t(SERVICES, 'When there are no services', 'Service details are coming soon'),
  'services.process.eyebrow': t(SERVICES, 'Steps label', 'The process'),
  'services.process.title': t(SERVICES, 'Steps heading', 'How a project runs, step by step'),
  'services.cta.title': t(SERVICES, 'Bottom band heading', 'Ready to start?'),
  'services.cta.text': t(
    SERVICES,
    'Bottom band text',
    'Tell us about your business and we will arrange a visit.',
    true,
  ),
  'services.cta.button': t(SERVICES, 'Bottom band button', 'Request a visit'),

  'service.hero.badge': t(SERVICE, 'Top label when not a numbered step', 'Service'),
  'service.overview.eyebrow': t(SERVICE, 'Overview label', 'Overview'),
  'service.overview.title': t(SERVICE, 'Overview heading', 'About {name}'),
  'service.problems.eyebrow': t(SERVICE, 'Problems label', 'Challenges'),
  'service.problems.title': t(SERVICE, 'Problems heading', 'Problems we solve'),
  'service.deliverables.eyebrow': t(SERVICE, 'Deliverables label', 'Deliverables'),
  'service.deliverables.title': t(SERVICE, 'Deliverables heading', 'What you receive'),
  'service.products.eyebrow': t(SERVICE, 'Products label', 'Products'),
  'service.products.title': t(SERVICE, 'Products heading', 'Included with these systems'),
  'service.faq.eyebrow': t(SERVICE, 'FAQ label', 'FAQ'),
  'service.faq.title': t(SERVICE, 'FAQ heading', 'Common questions'),
  'service.others.eyebrow': t(SERVICE, 'Other services label', 'Also included'),
  'service.others.title': t(SERVICE, 'Other services heading', 'Our other services'),

  'industries.seo.title': t(INDUSTRIES, 'Browser tab / Google title', 'Industries'),
  'industries.seo.description': t(
    INDUSTRIES,
    'Google description',
    'DIO Solutions software for supermarkets, retail shops, gyms and growing companies.',
    true,
  ),
  'industries.hero.eyebrow': t(INDUSTRIES, 'Top label', 'Industries'),
  'industries.hero.title': t(INDUSTRIES, 'Main heading', 'Made for counters, floors and offices'),
  'industries.hero.text': t(
    INDUSTRIES,
    'Intro text',
    'Every industry runs differently. Our systems are configured around the way your business really works.',
    true,
  ),
  'industries.empty.title': t(INDUSTRIES, 'When there are no industries', 'Industry pages are coming soon'),

  'industry.hero.badge': t(INDUSTRY, 'Top label', 'Industry'),
  'industry.challenges.eyebrow': t(INDUSTRY, 'Challenges label', 'Challenges'),
  'industry.challenges.title': t(INDUSTRY, 'Challenges heading', 'What slows this industry down'),
  'industry.products.eyebrow': t(INDUSTRY, 'Products label', 'Recommended products'),
  'industry.products.title': t(INDUSTRY, 'Products heading', 'Software for {name}'),
  'industry.process.eyebrow': t(INDUSTRY, 'Steps label', 'How we work'),
  'industry.process.title': t(INDUSTRY, 'Steps heading', 'From first visit to go-live'),

  'projects.seo.title': t(PROJECTS, 'Browser tab / Google title', 'Projects'),
  'projects.seo.description': t(
    PROJECTS,
    'Google description',
    'Case studies of DIO Solutions systems in real businesses.',
    true,
  ),
  'projects.hero.eyebrow': t(PROJECTS, 'Top label', 'Case studies'),
  'projects.hero.title': t(PROJECTS, 'Main heading', 'Our work in real businesses'),
  'projects.hero.text': t(
    PROJECTS,
    'Intro text',
    'See how our systems help businesses run their daily operations.',
    true,
  ),
  'projects.empty.title': t(PROJECTS, 'When there are no case studies: heading', 'Case studies are coming soon'),
  'projects.empty.text': t(
    PROJECTS,
    'When there are no case studies: text',
    'Ask us for references from businesses like yours.',
  ),
  'project.hero.badge': t(PROJECTS, 'Case study top label when no category', 'Case study'),
  'project.products.eyebrow': t(PROJECTS, 'Case study: products label', 'Products used'),
  'project.products.title': t(PROJECTS, 'Case study: products heading', 'Systems in this project'),
  'project.cta.title': t(PROJECTS, 'Case study: bottom band heading', 'Want results like this?'),

  'insights.seo.title': t(INSIGHTS, 'Browser tab / Google title', 'Insights'),
  'insights.seo.description': t(
    INSIGHTS,
    'Google description',
    'Articles and guides from DIO Solutions about digitalizing business operations.',
    true,
  ),
  'insights.hero.eyebrow': t(INSIGHTS, 'Top label', 'Insights'),
  'insights.hero.title': t(INSIGHTS, 'Main heading', 'Ideas for running a smarter business'),
  'insights.hero.text': t(
    INSIGHTS,
    'Intro text',
    'Practical articles about POS, ERP, payroll and using daily KPIs to grow.',
    true,
  ),
  'insights.empty.title': t(INSIGHTS, 'When there are no articles', 'Articles are coming soon'),
  'insight.hero.badge': t(INSIGHTS, 'Article top label when no category', 'Article'),
  'insight.related.eyebrow': t(INSIGHTS, 'Article: related label', 'Keep reading'),
  'insight.related.title': t(INSIGHTS, 'Article: related heading', 'Related articles'),

  'careers.seo.title': t(CAREERS, 'Browser tab / Google title', 'Careers'),
  'careers.seo.description': t(
    CAREERS,
    'Google description',
    'Join the DIO Solutions team. See open positions and apply online.',
    true,
  ),
  'careers.hero.eyebrow': t(CAREERS, 'Top label', 'Careers'),
  'careers.hero.title': t(CAREERS, 'Main heading', 'Build software that runs real businesses'),
  'careers.hero.text': t(
    CAREERS,
    'Intro text',
    'Work with a team that visits customers, builds their systems and sees the difference it makes.',
    true,
  ),
  'careers.list.eyebrow': t(CAREERS, 'Job list label', 'Open positions'),
  'careers.list.title': t(CAREERS, 'Job list heading', 'Current openings'),
  'job.hero.badge': t(CAREERS, 'Job: top label when no department', 'Open position'),
  'job.about.title': t(CAREERS, 'Job: description heading', 'About the role'),
  'job.requirements.title': t(CAREERS, 'Job: requirements heading', 'What we are looking for'),
  'job.apply.title': t(CAREERS, 'Job: application form heading', 'Apply for this role'),

  'contact.seo.title': t(CONTACT, 'Browser tab / Google title', 'Contact'),
  'contact.seo.description': t(
    CONTACT,
    'Google description',
    'Contact DIO Solutions about ERP, POS, payroll, gym management and BizOS software.',
    true,
  ),
  'contact.hero.eyebrow': t(CONTACT, 'Top label', 'Contact'),
  'contact.hero.title': t(CONTACT, 'Main heading', 'Let’s talk about your business'),
  'contact.hero.text': t(
    CONTACT,
    'Intro text',
    'Send us a message and our team will get back to you. Prefer to talk? Call us directly.',
    true,
  ),
  'contact.details.title': t(CONTACT, 'Contact details heading', 'Contact details'),
  'contact.details.text': t(
    CONTACT,
    'Contact details text',
    'We are happy to visit your business to understand your needs.',
    true,
  ),
  'contact.form.title': t(CONTACT, 'Form heading', 'Send us a message'),
  'contact.form.text': t(CONTACT, 'Form note', 'Fields marked * are required.'),
  'contact.globe.eyebrow': t(CONTACT, 'Globe section label', 'Where we are'),
  'contact.globe.title': t(
    CONTACT,
    'Globe section heading',
    'Based in Sri Lanka, working with businesses across the island',
  ),
  'contact.globe.text': t(
    CONTACT,
    'Globe section text',
    'Our team visits your business to understand how you work, then builds, trains and supports you on site.',
    true,
  ),

  'quote.seo.title': t(QUOTE, 'Browser tab / Google title', 'Request a quote'),
  'quote.seo.description': t(
    QUOTE,
    'Google description',
    'Request a quote or free demo for DIO Solutions software.',
    true,
  ),
  'quote.hero.eyebrow': t(QUOTE, 'Top label', 'Free demo & quote'),
  'quote.hero.title': t(QUOTE, 'Main heading', 'Get a quote for your business'),
  'quote.hero.text': t(
    QUOTE,
    'Intro text',
    'Tell us a little about your business. We will contact you to arrange a demo or an on-site visit.',
    true,
  ),
  'quote.step1.title': t(QUOTE, 'Step 1 heading', 'Tell us about your business'),
  'quote.step1.text': t(QUOTE, 'Step 1 text', 'Share what you need. It takes about two minutes.'),
  'quote.step2.title': t(QUOTE, 'Step 2 heading', 'We arrange a visit or call'),
  'quote.step2.text': t(QUOTE, 'Step 2 text', 'Our team contacts you to understand your requirements.'),
  'quote.step3.title': t(QUOTE, 'Step 3 heading', 'Receive your proposal'),
  'quote.step3.text': t(QUOTE, 'Step 3 text', 'A clear quote for the system, setup and training.'),
  'quote.form.title': t(QUOTE, 'Form heading', 'Your details'),
  'quote.form.text': t(QUOTE, 'Form note', 'Fields marked * are required.'),

  'cta.default.title': t(SHARED, 'Bottom band heading (used where no other is set)', 'Let’s talk about your business'),
  'cta.default.text': t(
    SHARED,
    'Bottom band text (used where no other is set)',
    'Our team will visit you, understand your needs and recommend the right system.',
    true,
  ),
  'cta.default.button': t(SHARED, 'Bottom band button (used where no other is set)', 'Book a free demo'),
  'footer.about': t(
    SHARED,
    'Footer: short company description',
    'Business software for supermarkets, retail shops, gyms and growing companies.',
    true,
  ),
  'footer.products': t(SHARED, 'Footer: products column heading', 'Products'),
  'footer.company': t(SHARED, 'Footer: company column heading', 'Company'),
  'footer.contact': t(SHARED, 'Footer: contact column heading', 'Contact'),
  'forms.success.title': t(SHARED, 'Form sent: heading', 'Thank you!'),
  'pages.eyebrow.about': t(SHARED, 'About page top label', 'About us'),
  'pages.eyebrow.faq': t(SHARED, 'FAQ page top label', 'Help'),
  'pages.eyebrow.legal': t(SHARED, 'Privacy / terms / cookies top label', 'Legal'),
  'pages.eyebrow.default': t(SHARED, 'Other pages top label', 'DIO Solutions'),
  'search.hero.title': t(SHARED, 'Search page heading', 'Search the website'),
  'search.empty.title': t(SHARED, 'Search: nothing found heading', 'Nothing found'),
  'search.empty.text': t(
    SHARED,
    'Search: nothing found text',
    'Try a different word, or contact our team and we will help.',
  ),
  'notfound.title': t(SHARED, 'Page not found: heading', 'This page has moved or does not exist'),
  'notfound.text': t(SHARED, 'Page not found: text', 'Let’s get you back on track.'),
  'error.title': t(SHARED, 'Error page: heading', 'Something went wrong'),
  'error.text': t(
    SHARED,
    'Error page: text',
    'Please refresh the page. If the problem continues, contact us and we will help you.',
    true,
  ),

  'whatsapp.label': t(NOTICES, 'WhatsApp button label', 'Chat on WhatsApp'),
  'nav.careers': t(NOTICES, 'Automatic “Careers” menu item', 'Careers'),
  'nav.agent': t(NOTICES, 'Automatic “Agent mode” menu item', 'Agent mode'),
  'cookies.title': t(NOTICES, 'Cookie notice: heading', 'Your privacy'),
  'cookies.text': t(
    NOTICES,
    'Cookie notice: text',
    'We count visits anonymously, without cookies. Videos and chat from other companies may set cookies — allow them?',
    true,
  ),
  'cookies.accept': t(NOTICES, 'Cookie notice: allow button', 'Allow all'),
  'cookies.necessary': t(NOTICES, 'Cookie notice: decline button', 'Only necessary'),
  'cookies.policy': t(NOTICES, 'Cookie notice: policy link', 'Cookie policy'),
  'cookies.settings': t(NOTICES, 'Footer: reopen cookie choice', 'Cookie settings'),

  'booking.seo.title': t(BOOKING, 'Browser tab / Google title', 'Book a free demo'),
  'booking.hero.eyebrow': t(BOOKING, 'Top label', 'Free demo'),
  'booking.hero.title': t(BOOKING, 'Main heading', 'Pick a time for your free demo'),
  'booking.hero.text': t(
    BOOKING,
    'Intro text',
    'Choose a day and time that suits you. We will show you the system online, by phone, or at your business.',
    true,
  ),
  'booking.step.day': t(BOOKING, 'Step 1 heading', 'Choose a day'),
  'booking.step.time': t(BOOKING, 'Step 2 heading', 'Choose a time'),
  'booking.step.details': t(BOOKING, 'Step 3 heading', 'Your details'),
  'booking.none': t(BOOKING, 'When no times are free', 'No free times right now. Please send us a quote request and we will call you.', true),
  'booking.done.title': t(BOOKING, 'Booked: heading', 'You are booked in!'),
  'booking.done.text': t(BOOKING, 'Booked: text', 'We have emailed you the details and a calendar invitation.', true),
  'booking.quote.link': t(BOOKING, 'Link to the quote form', 'Prefer to send your requirements instead? Request a quote'),

  'pricing.seo.title': t(PRICING, 'Browser tab / Google title', 'Pricing'),
  'pricing.hero.eyebrow': t(PRICING, 'Top label', 'Pricing'),
  'pricing.hero.title': t(PRICING, 'Main heading', 'Simple packages for every size of business'),
  'pricing.hero.text': t(PRICING, 'Intro text', 'Prices are a guide. Every business is different — we confirm the final price after a free visit.', true),
  'pricing.popular': t(PRICING, 'Label on the highlighted plan', 'Most popular'),
  'pricing.choose': t(PRICING, 'Plan button', 'Get started'),
  'pricing.empty': t(PRICING, 'When no prices are published', 'Prices are prepared for each business. Book a free demo and we will send you a quote.', true),
  'pricing.note': t(PRICING, 'Small print under the plans', 'All prices exclude taxes. Hardware, installation and training are quoted separately.', true),

  'finder.seo.title': t(FINDER, 'Browser tab / Google title', 'Which system fits my business?'),
  'finder.hero.eyebrow': t(FINDER, 'Top label', '1-minute quiz'),
  'finder.hero.title': t(FINDER, 'Main heading', 'Find the right system for your business'),
  'finder.hero.text': t(FINDER, 'Intro text', 'Answer a few quick questions and we will suggest the best fit.', true),
  'finder.result.title': t(FINDER, 'Result heading', 'Our recommendation for you'),
  'finder.result.text': t(FINDER, 'Result text', 'Based on your answers, these systems fit your business best.', true),
  'finder.restart': t(FINDER, 'Start again button', 'Start again'),
  'finder.cta': t(FINDER, 'Link on the Products page', 'Not sure which one? Take the 1-minute quiz'),

  'product.video.eyebrow': t(EXTRAS, 'Video label', 'See it in action'),
  'product.video.title': t(EXTRAS, 'Video heading', 'Watch {name} in a short video'),
  'product.video.consent': t(EXTRAS, 'Video: before loading', 'This video is hosted by YouTube, which may set cookies.', true),
  'product.video.play': t(EXTRAS, 'Video: play button', 'Play video'),
  'product.brochure.button': t(EXTRAS, 'Brochure button', 'Download brochure'),
  'product.brochure.title': t(EXTRAS, 'Brochure form heading', 'Get the {name} brochure'),
  'product.brochure.text': t(EXTRAS, 'Brochure form text', 'Leave your details and the PDF downloads straight away.', true),
  'product.prices.eyebrow': t(EXTRAS, 'Prices label', 'Pricing'),
  'product.prices.title': t(EXTRAS, 'Prices heading', '{name} packages'),
  'product.prices.link': t(EXTRAS, 'Link to all prices', 'Compare all prices'),

  'assistant.title': t(ASSISTANT, 'Chat window heading', 'DIO assistant'),
  'assistant.subtitle': t(ASSISTANT, 'Chat window subheading', 'Answers about our systems and support'),
  'assistant.open': t(ASSISTANT, 'Chat button label (screen readers)', 'Open the chat assistant'),
  'assistant.close': t(ASSISTANT, 'Close button label (screen readers)', 'Close the chat assistant'),
  'assistant.placeholder': t(ASSISTANT, 'Message box placeholder', 'Type your question…'),
  'assistant.send': t(ASSISTANT, 'Send button label (screen readers)', 'Send'),
  'assistant.thinking': t(ASSISTANT, 'While waiting for an answer', 'Thinking…'),
  'assistant.error': t(ASSISTANT, 'When the answer fails', 'Sorry, I could not answer just now. Please try again, or contact our team.', true),
  'assistant.suggest1': t(ASSISTANT, 'Suggested question 1', 'Which system is right for a supermarket?'),
  'assistant.suggest2': t(ASSISTANT, 'Suggested question 2', 'Do you train our staff?'),
  'assistant.suggest3': t(ASSISTANT, 'Suggested question 3', 'How do I get a price?'),
  'assistant.note': t(ASSISTANT, 'Small print under the chat', 'Answers come from our website and may be incomplete.'),
  'assistant.human': t(ASSISTANT, 'Link to a person', 'Talk to a person'),

  'reviews.eyebrow': t(HOME, 'Reviews label', 'Reviews'),
  'reviews.title': t(HOME, 'Reviews heading', 'What our customers say'),
  'reviews.clients': t(HOME, 'Client logos heading', 'Businesses that work with us'),

  'calc.price.seo': t(CALC, 'Price calculator: name', 'Price calculator'),
  'calc.price.title': t(CALC, 'Price calculator: heading', 'How much does it cost?'),
  'calc.price.text': t(CALC, 'Price calculator: intro', 'Choose what you need and see a price estimate in a few seconds.', true),
  'calc.price.extras': t(CALC, 'Price calculator: extras heading', 'Add what you need'),
  'calc.price.single': t(CALC, 'Price calculator: no choices', 'This product has one price.', true),
  'calc.price.result': t(CALC, 'Price calculator: result label', 'Your estimate'),
  'calc.price.note': t(CALC, 'Price calculator: small print', 'This is an estimate, not a final price. We confirm the exact price after we understand your business.', true),
  'calc.price.button': t(CALC, 'Price calculator: button', 'Get my exact quote'),
  'calc.savings.seo': t(CALC, 'Savings calculator: name', 'Savings calculator'),
  'calc.savings.title': t(CALC, 'Savings calculator: heading', 'How much time and money can you save?'),
  'calc.savings.text': t(CALC, 'Savings calculator: intro', 'Tell us how long your team spends on these jobs now. We show what software could save you.', true),
  'calc.savings.tasks': t(CALC, 'Savings calculator: list heading', 'Hours your team spends every month'),
  'calc.savings.tasksHint': t(CALC, 'Savings calculator: list hint', 'Change the numbers to match your business.', true),
  'calc.savings.cost': t(CALC, 'Savings calculator: cost question', 'Cost of one staff hour'),
  'calc.savings.result': t(CALC, 'Savings calculator: result label', 'You could save'),
  'calc.savings.note': t(CALC, 'Savings calculator: small print', 'This is an estimate based on your numbers. Real results are different for every business.', true),
  'calc.savings.button': t(CALC, 'Savings calculator: button', 'See it in a free demo'),

  'events.seo': t(EVENTS, 'Name in menus and browser tab', 'Online workshops'),
  'events.eyebrow': t(EVENTS, 'Top label', 'Free online workshop'),
  'events.title': t(EVENTS, 'Main heading', 'Learn from our team, free'),
  'events.text': t(EVENTS, 'Intro text', 'Short online workshops about software, stock, sales and payroll. Ask your questions live.', true),
  'events.empty': t(EVENTS, 'When nothing is planned', 'No workshop is planned right now.', true),
  'events.past': t(EVENTS, 'Recordings heading', 'Watch past workshops'),
  'events.form': t(EVENTS, 'Registration heading', 'Save my seat'),

  'tutorials.seo': t(EVENTS, 'Video tutorials: name', 'Video tutorials'),
  'tutorials.title': t(EVENTS, 'Video tutorials: heading', 'Learn by watching'),
  'tutorials.text': t(EVENTS, 'Video tutorials: intro', 'Short videos that show how to use each DIO system, step by step.', true),

  'refer.seo': t(REFER, 'Name in menus and browser tab', 'Recommend a friend'),
  'refer.eyebrow': t(REFER, 'Top label', 'Recommend DIO Solutions'),
  'refer.title': t(REFER, 'Main heading', 'Do you know a business that needs better software?'),
  'refer.text': t(REFER, 'Intro text', 'Tell us about them. We will help them as well as we can.', true),
  'refer.step1': t(REFER, 'Step 1', 'Ask your friend and fill in this form'),
  'refer.step2': t(REFER, 'Step 2', 'We call your friend'),
  'refer.step3': t(REFER, 'Step 3', 'We tell them how we can help'),
  'refer.form': t(REFER, 'Form heading', 'Who should we contact?'),
  'invite.title': t(REFER, 'Invitation page: heading', '{company} recommends DIO Solutions'),
  'invite.text': t(REFER, 'Invitation page: intro', 'We build software for businesses like yours. Leave your details and our team will call you.', true),
  'invite.form': t(REFER, 'Invitation page: form heading', 'Tell us how to reach you'),

  'newsletter.title': t(NEWS, 'Footer heading', 'Get tips for your business'),
  'newsletter.text': t(NEWS, 'Footer text', 'Useful tips and news by email, about once a month.', true),
  'newsletter.open': t(NEWS, 'Footer: first button', 'Sign up for the newsletter'),
  'newsletter.button': t(NEWS, 'Sign-up button', 'Sign up'),
  'newsletter.note': t(NEWS, 'Small print', 'By signing up you agree to receive our emails. You can stop at any time.', true),
  'newsletter.sent': t(NEWS, 'After signing up', 'Almost done! Please check your email and click the link.', true),
  'newsletter.confirmed.title': t(NEWS, 'Confirmed: heading', 'You are signed up'),
  'newsletter.confirmed.text': t(NEWS, 'Confirmed: text', 'Thank you! You will receive our next newsletter.', true),
  'newsletter.stop.title': t(NEWS, 'Unsubscribe: heading', 'Stop the newsletter?'),
  'newsletter.stop.text': t(NEWS, 'Unsubscribe: text', 'You will not receive our newsletter any more.', true),
  'newsletter.stop.button': t(NEWS, 'Unsubscribe: button', 'Yes, stop the emails'),
  'newsletter.stopped.title': t(NEWS, 'Stopped: heading', 'Done'),
  'newsletter.stopped.text': t(NEWS, 'Stopped: text', 'You will not receive our newsletter any more. You can sign up again at any time.', true),

  'agent.eyebrow': t(AGENT, 'Small label above the heading', 'Agent mode'),
  'agent.title': t(AGENT, 'Heading', 'Talk to the DIO AI agent'),
  'agent.text': t(AGENT, 'Intro', 'Ask about our systems by voice or by typing — in English or Sinhala. Answers come from our website.', true),
  'agent.loading': t(AGENT, 'While the 3D face loads', 'Starting the agent…'),
  'agent.state.idle': t(AGENT, 'Status: waiting', 'Press the microphone and speak'),
  'agent.state.idleTyping': t(AGENT, 'Status: waiting (no voice input in this browser)', 'Type your question'),
  'agent.state.listening': t(AGENT, 'Status: listening', 'Listening…'),
  'agent.state.thinking': t(AGENT, 'Status: thinking', 'Thinking…'),
  'agent.state.speaking': t(AGENT, 'Status: speaking', 'Speaking…'),
  'agent.state.error': t(AGENT, 'Status: problem', 'Something went wrong'),
  'agent.mic.start': t(AGENT, 'Microphone button: start', 'Start talking'),
  'agent.mic.stop': t(AGENT, 'Microphone button: stop', 'Stop listening'),
  'agent.speech.stop': t(AGENT, 'Button: stop the voice', 'Stop speaking'),
  'agent.voice.on': t(AGENT, 'Voice replies switch: on', 'Voice replies on'),
  'agent.voice.off': t(AGENT, 'Voice replies switch: off', 'Voice replies off'),
  'agent.lang': t(AGENT, 'Language switch label', 'Language I speak'),
  'agent.unsupported': t(AGENT, 'Browser cannot listen', 'Talking works in Chrome, Edge and Safari. You can still type your question.', true),
  'agent.blocked': t(AGENT, 'Microphone blocked', 'The microphone is blocked. Allow it with the icon in the address bar, or type your question.', true),
  'agent.nothing': t(AGENT, 'Nothing was heard', 'I didn’t hear anything. Press the microphone and try again.'),
  'agent.voiceError': t(AGENT, 'Speech service failed', 'Voice input is not available right now. Please type your question.', true),
  'agent.noSinhalaVoice': t(AGENT, 'No Sinhala voice on the device', 'This device has no Sinhala voice, so Sinhala answers are shown as text. Microsoft Edge on Windows has one.', true),
  'agent.noFace': t(AGENT, '3D view not available', 'The 3D view is not available on this device. Everything else works.', true),
  'agent.conversation': t(AGENT, 'Conversation panel heading', 'Conversation'),
  'agent.clear': t(AGENT, 'Button: clear the conversation', 'Clear'),
  'agent.empty': t(AGENT, 'Before the first question', 'Try asking:'),
  'agent.placeholder': t(AGENT, 'Message box placeholder', 'Type your question…'),
  'agent.send': t(AGENT, 'Send button (screen readers)', 'Send'),
  'agent.you': t(AGENT, 'Label for the visitor', 'You'),
  'agent.name': t(AGENT, 'Label for the agent', 'DIO agent'),
  'agent.demo': t(AGENT, 'Button: book a demo', 'Book a free demo'),
  'agent.quote': t(AGENT, 'Button: request a quote', 'Request a quote'),
  'agent.privacy': t(AGENT, 'Small print', 'Your voice is turned into text by your browser’s speech service. Conversations are not saved.', true),
} satisfies Record<string, TextDef>

export type TextKey = keyof typeof TEXTS

/** Groups in display order, for the admin editor. */
export function textGroups(): { group: string; keys: TextKey[] }[] {
  const groups = new Map<string, TextKey[]>()
  for (const key of Object.keys(TEXTS) as TextKey[]) {
    const g = TEXTS[key].group
    groups.set(g, [...(groups.get(g) ?? []), key])
  }
  return [...groups].map(([group, keys]) => ({ group, keys }))
}

/** Fill `{name}`-style placeholders. */
export function fillText(text: string, vars?: Record<string, string>): string {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m) : text
}

/** Website wording: the admin's version when set, otherwise the built-in default. */
export function useText() {
  const { data: settings } = useSettings()
  const raw = settings?.['site.texts']
  const overrides = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined

  return useCallback(
    (key: TextKey, vars?: Record<string, string>) => {
      const custom = overrides?.[key]
      return fillText(typeof custom === 'string' && custom.trim() !== '' ? custom : TEXTS[key].default, vars)
    },
    [overrides],
  )
}
