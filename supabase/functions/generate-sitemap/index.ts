import { getCorsHeaders } from "../_shared/cors.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const DOMAIN = 'https://finatix.io'

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const { data: courses, error } = await supabase
      .from('courses')
      .select('slug, updated_at')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching courses')
      throw error
    }

    const staticPages = [
      { path: '/', priority: '1.0', changefreq: 'weekly' },
      { path: '/courses', priority: '0.9', changefreq: 'weekly' },
      { path: '/pricing', priority: '0.8', changefreq: 'monthly' },
      { path: '/about', priority: '0.7', changefreq: 'monthly' },
      { path: '/contact', priority: '0.6', changefreq: 'monthly' },
      { path: '/auth', priority: '0.5', changefreq: 'monthly' },
      { path: '/discussions', priority: '0.7', changefreq: 'daily' },
    ]

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`

    for (const page of staticPages) {
      xml += `  <url>
    <loc>${DOMAIN}${page.path}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>
`
    }

    if (courses && courses.length > 0) {
      for (const course of courses) {
        const lastmod = course.updated_at 
          ? new Date(course.updated_at).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0]
        
        xml += `  <url>
    <loc>${DOMAIN}/courses/${course.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
`
      }
    }

    xml += `</urlset>`

    return new Response(xml, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  } catch (_error) {
    console.error('Sitemap generation error')
    return new Response(
      JSON.stringify({ error: 'Failed to generate sitemap' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
