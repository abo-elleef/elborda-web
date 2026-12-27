class ApplicationController < ActionController::Base
  before_action :authenticate_user, :set_locale
  include ApplicationHelper
  
  include Pagy::Backend

  FEATURED_POEM_ID = 1 # بردة المديح

  def home
    @poems = Poem.includes(:links, {chapters: [:lines, :links]}).where(published: true).all
    @poem ||= params[:id].present? ? @poems.find(params[:id]) : @poems.sample
    respond_to do |format|
      format.html do
        @header = t('navbar.poems')
        render 'layouts/home'
      end
      format.json do
        hash = {poems: @poems.map { |poem| PoemIndexPresenter.new(poem).to_json}, poem_of_day: PoemShowPresenter.new(@poem).to_json}
        render json: JSON.generate(hash), status: :ok
      end
    end
  end

  def werds
    @werds = Werd.all
    respond_to do |format|
      format.html do
        @header = t('navbar.werds')
        render 'layouts/awrad'
      end
      format.json do
        werds_json = @werds.map  { |werd| WerdPresenter.new(werd).to_json }
        render json: werds_json , status: :ok
      end
    end
  end

  def show
    @werd = Werd.find(params[:id])
    respond_to do |format|
      format.html do
        @header = t('navbar.werds') + ": " + @werd.name
        render 'layouts/awrad_show'
      end
      format.json do
        render json: WerdPresenter.new(@werd).to_json, status: :ok
      end
    end

  end

  def grid_home
    respond_to do |format|
      format.html do
        @header = t('navbar.poems')
        # Titles only: the list and the search never need the verses.
        @poems = Poem.published.order(id: :asc).select(:id, :name, :name_en, :name_fr).to_a
        @featured = Poem.published.find_by(id: FEATURED_POEM_ID)
        @werds = Werd.all
        @dalaels = Dalael.published
        @salats = Salat.published
        render 'layouts/grid_home'
      end
      format.json do
        @poems = Poem.published.order(id: :asc)
        poems_array = @poems.map { |poem| PoemIndexPresenter.new(poem).to_json}
        render json: JSON.generate(poems_array), status: :ok
      end
    end
  end

  def mobile
    @poems = Poem.includes(:links, {chapters: [:lines, :links]}).where(published: true).order(:id).all
    body = {}
    @poems.map { |p| body[p.id] = MobilePresenter.new(p).present }
    render json: JSON.generate(body), status: :ok
  end

  def privacy
    @header = 'سياسة الخصوصية: تطبيق أوراد البرهامية'
    render 'layouts/privacy'
  end


  def authenticate_user
    true
  end

  def set_related_poems
    @related_poems = Poem.published.where.not(id: @poem.id).order("RANDOM()").limit(10)
  end

  private

  def set_locale
    I18n.locale = params[:locale] || cookies[:locale] || I18n.default_locale
    cookies[:locale] = I18n.locale
  end

  # def extract_locale_from_accept_language_header
  #   request.env['HTTP_ACCEPT_LANGUAGE'].scan(/^[a-z]{2}/).first if request.env['HTTP_ACCEPT_LANGUAGE']
  # end
end
